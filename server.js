const express = require("express");
const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3").verbose();
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const bcrypt = require("bcryptjs");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 3000;

const ROOT = __dirname;
const DB_DIR = path.join(ROOT, "database");
const DB_PATH = path.join(DB_DIR, "inventory.db");
const UPLOAD_DIR = path.join(ROOT, "images");
const LOW_STOCK_THRESHOLD = 5;

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const db = new sqlite3.Database(DB_PATH);

function computeStatus(stock) {
  if (stock <= 0) return "Out of Stock";
  if (stock <= LOW_STOCK_THRESHOLD) return "Low Stock";
  return "Available";
}

function initDb() {
  db.serialize(() => {
    db.run("PRAGMA foreign_keys = ON");
    db.run(
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL
      )`,
    );
    db.run(
      `CREATE TABLE IF NOT EXISTS uniforms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        department TEXT NOT NULL,
        size TEXT NOT NULL,
        price REAL NOT NULL,
        stock INTEGER NOT NULL,
        image TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
    );
    db.run(
      `CREATE TABLE IF NOT EXISTS stock_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uniform_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        date TEXT NOT NULL DEFAULT (datetime('now')),
        remarks TEXT,
        FOREIGN KEY (uniform_id) REFERENCES uniforms(id) ON DELETE CASCADE
      )`,
    );
  });

  const adminHash = bcrypt.hashSync("admin123", 10);

  db.get("SELECT COUNT(*) AS count FROM users", (err, row) => {
    if (err) {
      console.error("Failed to check users:", err);
      return;
    }
    if (row.count === 0) {
      db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", [
        "admin",
        adminHash,
        "admin",
      ]);
    }
  });

  db.get("SELECT COUNT(*) AS count FROM uniforms", (err, row) => {
    if (err) {
      console.error("Failed to check uniforms:", err);
      return;
    }
    if (row.count === 0) {
      const samples = [
        {
          name: "STI College Type A Uniform",
          category: "Uniform",
          department: "College",
          size: "M",
          price: 750,
          stock: 12,
        },
        {
          name: "STI College Type B Uniform",
          category: "Uniform",
          department: "College",
          size: "L",
          price: 780,
          stock: 4,
        },
        {
          name: "STI Senior High Type A Uniform",
          category: "Uniform",
          department: "Senior High",
          size: "S",
          price: 680,
          stock: 0,
        },
        {
          name: "STI Senior High Type B Uniform",
          category: "Uniform",
          department: "Senior High",
          size: "M",
          price: 700,
          stock: 9,
        },
        {
          name: "STI PE Shirt",
          category: "PE",
          department: "College",
          size: "XL",
          price: 450,
          stock: 18,
        },
        {
          name: "STI PE Jogging Pants",
          category: "PE",
          department: "Senior High",
          size: "L",
          price: 520,
          stock: 6,
        },
        {
          name: "STI Shirt Classic Blue",
          category: "STI Shirt",
          department: "College",
          size: "M",
          price: 350,
          stock: 20,
        },
        {
          name: "STI Shirt Classic Yellow",
          category: "STI Shirt",
          department: "Senior High",
          size: "S",
          price: 350,
          stock: 3,
        },
      ];

      const stmt = db.prepare(
        `INSERT INTO uniforms
          (name, category, department, size, price, stock, image, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );

      samples.forEach((item) => {
        stmt.run([
          item.name,
          item.category,
          item.department,
          item.size,
          item.price,
          item.stock,
          "",
          computeStatus(item.stock),
        ]);
      });

      stmt.finalize();
    }
  });
}

function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function parseUniformPayload(body) {
  const name = (body.name || "").trim();
  const category = (body.category || "").trim();
  const department = (body.department || "").trim();
  const size = (body.size || "").trim();
  const price = Number(body.price);
  const stock = parseInt(body.stock, 10);

  if (!name || !category || !department || !size) {
    return { error: "All fields are required." };
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: "Price must be a valid number." };
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { error: "Stock must be a non-negative integer." };
  }

  return { name, category, department, size, price, stock };
}

function handleError(res, err) {
  console.error(err);
  res.status(500).json({ message: "Server error" });
}

initDb();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    store: new SQLiteStore({ db: "sessions.db", dir: DB_DIR }),
    secret: process.env.SESSION_SECRET || "sti-uniform-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" },
  }),
);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${safeName}`);
  },
});
const upload = multer({ storage });

app.get("/", (req, res) => res.sendFile(path.join(ROOT, "index.html")));
app.get("/inventory", (req, res) =>
  res.sendFile(path.join(ROOT, "inventory.html")),
);
app.get("/inventory.html", (req, res) =>
  res.sendFile(path.join(ROOT, "inventory.html")),
);
app.get("/details", (req, res) =>
  res.sendFile(path.join(ROOT, "details.html")),
);
app.get("/details.html", (req, res) =>
  res.sendFile(path.join(ROOT, "details.html")),
);

app.get("/admin", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "login.html")),
);
app.get("/admin/login", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "login.html")),
);
app.get("/admin/login.html", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "login.html")),
);
app.get("/admin/dashboard", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "dashboard.html")),
);
app.get("/admin/dashboard.html", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "dashboard.html")),
);
app.get("/admin/inventory", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "inventory.html")),
);
app.get("/admin/inventory.html", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "inventory.html")),
);
app.get("/admin/logs", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "logs.html")),
);
app.get("/admin/logs.html", (req, res) =>
  res.sendFile(path.join(ROOT, "admin", "logs.html")),
);

app.use("/css", express.static(path.join(ROOT, "css")));
app.use("/js", express.static(path.join(ROOT, "js")));
app.use("/admin", express.static(path.join(ROOT, "admin")));
app.use("/images", express.static(path.join(ROOT, "images")));

app.post("/api/auth/login", async (req, res) => {
  try {
    const username = (req.body.username || "").trim();
    const password = req.body.password || "";

    const user = await dbGet("SELECT * FROM users WHERE username = ?", [
      username,
    ]);
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    const ok = bcrypt.compareSync(password, user.password);
    if (!ok || user.role !== "admin") {
      return res.status(401).json({ message: "Invalid credentials." });
    }

    req.session.user = {
      id: user.id,
      username: user.username,
      role: user.role,
    };
    res.json({ message: "Login successful." });
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out." });
  });
});

app.get("/api/auth/me", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Unauthorized." });
  }
  res.json({ user: req.session.user });
});

app.get("/api/uniforms", async (req, res) => {
  try {
    const { search, category, department, size } = req.query;
    const filters = [];
    const params = [];

    if (search) {
      filters.push("name LIKE ?");
      params.push(`%${search}%`);
    }
    if (category) {
      filters.push("category = ?");
      params.push(category);
    }
    if (department) {
      filters.push("department = ?");
      params.push(department);
    }
    if (size) {
      filters.push("size = ?");
      params.push(size);
    }

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const rows = await dbAll(
      `SELECT * FROM uniforms ${where} ORDER BY datetime(created_at) DESC`,
      params,
    );

    const result = rows.map((row) => ({
      ...row,
      status: computeStatus(row.stock),
    }));
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/uniforms/:id", async (req, res) => {
  try {
    const row = await dbGet("SELECT * FROM uniforms WHERE id = ?", [
      req.params.id,
    ]);
    if (!row) return res.status(404).json({ message: "Not found." });
    res.json({ ...row, status: computeStatus(row.stock) });
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/suggestions", async (req, res) => {
  try {
    const query = (req.query.query || "").trim();
    if (query.length < 2) return res.json([]);
    const rows = await dbAll(
      "SELECT DISTINCT name FROM uniforms WHERE name LIKE ? LIMIT 5",
      [`%${query}%`],
    );
    res.json(rows.map((r) => r.name));
  } catch (err) {
    handleError(res, err);
  }
});

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(401).json({ message: "Unauthorized." });
  }
  next();
}

app.get("/api/admin/summary", requireAdmin, async (req, res) => {
  try {
    const totalStocksRow = await dbGet(
      "SELECT COALESCE(SUM(stock), 0) AS total FROM uniforms",
    );
    const lowStockRow = await dbGet(
      "SELECT COUNT(*) AS count FROM uniforms WHERE stock > 0 AND stock <= ?",
      [LOW_STOCK_THRESHOLD],
    );
    const totalUniformsRow = await dbGet(
      "SELECT COUNT(*) AS count FROM uniforms",
    );
    const recentlyAddedRow = await dbGet(
      "SELECT COUNT(*) AS count FROM uniforms WHERE datetime(created_at) >= datetime('now','-7 days')",
    );

    const lowStockList = await dbAll(
      "SELECT id, name, size, stock, category, department FROM uniforms WHERE stock > 0 AND stock <= ? ORDER BY stock ASC LIMIT 5",
      [LOW_STOCK_THRESHOLD],
    );
    const recentItems = await dbAll(
      "SELECT id, name, size, stock, created_at FROM uniforms ORDER BY datetime(created_at) DESC LIMIT 5",
    );

    res.json({
      totalStocks: totalStocksRow.total,
      lowStockItems: lowStockRow.count,
      totalUniformTypes: totalUniformsRow.count,
      recentlyAdded: recentlyAddedRow.count,
      lowStockList,
      recentItems,
    });
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/admin/uniforms", requireAdmin, async (req, res) => {
  try {
    const { search, category, department, size } = req.query;
    const filters = [];
    const params = [];

    if (search) {
      filters.push("name LIKE ?");
      params.push(`%${search}%`);
    }
    if (category) {
      filters.push("category = ?");
      params.push(category);
    }
    if (department) {
      filters.push("department = ?");
      params.push(department);
    }
    if (size) {
      filters.push("size = ?");
      params.push(size);
    }

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const rows = await dbAll(
      `SELECT * FROM uniforms ${where} ORDER BY datetime(created_at) DESC`,
      params,
    );
    const result = rows.map((row) => ({
      ...row,
      status: computeStatus(row.stock),
    }));
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.post(
  "/api/admin/uniforms",
  requireAdmin,
  upload.single("image"),
  async (req, res) => {
    try {
      const data = parseUniformPayload(req.body);
      if (data.error) return res.status(400).json({ message: data.error });

      const imagePath = req.file ? `/images/${req.file.filename}` : "";
      const status = computeStatus(data.stock);

      const result = await dbRun(
        `INSERT INTO uniforms
          (name, category, department, size, price, stock, image, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.name,
          data.category,
          data.department,
          data.size,
          data.price,
          data.stock,
          imagePath,
          status,
        ],
      );

      res.json({ id: result.lastID });
    } catch (err) {
      handleError(res, err);
    }
  },
);

app.put(
  "/api/admin/uniforms/:id",
  requireAdmin,
  upload.single("image"),
  async (req, res) => {
    try {
      const existing = await dbGet("SELECT * FROM uniforms WHERE id = ?", [
        req.params.id,
      ]);
      if (!existing) return res.status(404).json({ message: "Not found." });

      const data = parseUniformPayload(req.body);
      if (data.error) return res.status(400).json({ message: data.error });

      const imagePath = req.file
        ? `/images/${req.file.filename}`
        : existing.image || "";
      const status = computeStatus(data.stock);

      await dbRun(
        `UPDATE uniforms SET
          name = ?, category = ?, department = ?, size = ?, price = ?, stock = ?, image = ?, status = ?
         WHERE id = ?`,
        [
          data.name,
          data.category,
          data.department,
          data.size,
          data.price,
          data.stock,
          imagePath,
          status,
          req.params.id,
        ],
      );

      res.json({ message: "Updated." });
    } catch (err) {
      handleError(res, err);
    }
  },
);

app.delete("/api/admin/uniforms/:id", requireAdmin, async (req, res) => {
  try {
    const existing = await dbGet("SELECT * FROM uniforms WHERE id = ?", [
      req.params.id,
    ]);
    if (!existing) return res.status(404).json({ message: "Not found." });

    await dbRun("DELETE FROM uniforms WHERE id = ?", [req.params.id]);

    if (existing.image && existing.image.startsWith("/images/")) {
      const relativePath = existing.image.replace(/^\//, "");
      const filePath = path.join(ROOT, relativePath);
      fs.unlink(filePath, () => {});
    }

    res.json({ message: "Deleted." });
  } catch (err) {
    handleError(res, err);
  }
});

app.post("/api/admin/uniforms/:id/stock", requireAdmin, async (req, res) => {
  try {
    const action = (req.body.action || "").trim();
    const quantity = parseInt(req.body.quantity, 10);
    const remarks = (req.body.remarks || "").trim();

    if (!["add", "reduce"].includes(action)) {
      return res.status(400).json({ message: "Invalid action." });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ message: "Quantity must be positive." });
    }

    const item = await dbGet("SELECT * FROM uniforms WHERE id = ?", [
      req.params.id,
    ]);
    if (!item) return res.status(404).json({ message: "Not found." });

    let newStock = item.stock;
    if (action === "add") newStock += quantity;
    if (action === "reduce") newStock -= quantity;

    if (newStock < 0) {
      return res.status(400).json({ message: "Stock cannot be negative." });
    }

    const status = computeStatus(newStock);

    await dbRun("UPDATE uniforms SET stock = ?, status = ? WHERE id = ?", [
      newStock,
      status,
      req.params.id,
    ]);

    await dbRun(
      "INSERT INTO stock_logs (uniform_id, action, quantity, remarks) VALUES (?, ?, ?, ?)",
      [req.params.id, action, quantity, remarks],
    );

    res.json({ stock: newStock, status });
  } catch (err) {
    handleError(res, err);
  }
});

app.get("/api/admin/stock-logs", requireAdmin, async (req, res) => {
  try {
    const rows = await dbAll(
      `SELECT stock_logs.*, uniforms.name, uniforms.size, uniforms.category, uniforms.department
       FROM stock_logs
       JOIN uniforms ON uniforms.id = stock_logs.uniform_id
       ORDER BY datetime(stock_logs.date) DESC
       LIMIT 200`,
    );
    res.json(rows);
  } catch (err) {
    handleError(res, err);
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
