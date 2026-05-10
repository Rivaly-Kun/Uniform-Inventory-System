# STI Uniform Inventory & Availability System

A modern web application for managing and tracking STI uniforms and apparel inventory with separate public and admin interfaces.

## Overview

This system allows students and the public to browse available uniforms in real-time, while providing administrators with a comprehensive dashboard to manage inventory, track stock movements, and monitor low-stock alerts.

## Features

### Public Features
- **Browse Uniforms** – View all available uniforms and STI shirts
- **Live Stock Status** – See availability, low stock, or out of stock status
- **Smart Search** – Search uniforms by name with auto-suggestions
- **Advanced Filters** – Filter by category, department, and size
- **Responsive Design** – Works seamlessly on mobile, tablet, and desktop
- **Product Details** – View full product information including price and specifications

### Admin Features
- **Secure Login** – Session-based authentication with encrypted passwords
- **Dashboard Analytics** – Monitor total stocks, low stock items, uniform types, and recent additions
- **Inventory Management** – Add, edit, and delete uniform listings
- **Stock Tracking** – Add or reduce stock quantities with remarks
- **Stock Logs** – Complete audit trail of all stock movements
- **Image Upload** – Upload and manage uniform product images
- **Low Stock Alerts** – Automatic alerts for items below threshold
- **Printable Reports** – Generate inventory reports for printing

## Tech Stack

### Backend
- **Node.js** – JavaScript runtime
- **Express.js** – Web framework
- **SQLite3** – Lightweight relational database
- **bcryptjs** – Password hashing
- **express-session** – Session management
- **multer** – File upload handling
- **connect-sqlite3** – SQLite session store

### Frontend
- **HTML5** – Semantic markup
- **CSS3** – Modern styling with animations
- **JavaScript (Vanilla)** – Client-side interactivity
- **Fetch API** – HTTP requests

### Design
- **STI Color Palette** – Blue (#0b4dbb), Yellow (#f2c200)
- **Modern Typography** – Sora & Syne fonts
- **Glassmorphism & Gradients** – Contemporary UI patterns
- **Responsive Grid System** – Mobile-first approach

## Installation

### Prerequisites
- Node.js 14+ and npm
- Windows, macOS, or Linux

### Setup Steps

1. **Navigate to project folder**
   ```bash
   cd "inventory system unif"
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   npm start
   ```

4. **Access the application**
   - Public site: `http://localhost:3000`
   - Admin panel: `http://localhost:3000/admin`

## Default Credentials

```
Username: admin
Password: admin123
```

## Folder Structure

```
inventory system unif/
├── css/
│   ├── styles.css          # Public UI styles
│   └── admin.css           # Admin panel styles
├── js/
│   ├── app.js              # Public page logic
│   └── admin.js            # Admin panel logic
├── admin/                  # Admin pages
│   ├── login.html
│   ├── dashboard.html
│   ├── inventory.html
│   └── logs.html
├── database/
│   ├── schema.sql          # Database schema reference
│   └── inventory.db        # SQLite database (auto-created)
├── images/                 # Uploaded uniform images
├── index.html              # Home page
├── inventory.html          # Public inventory page
├── details.html            # Product details page
├── server.js               # Express server
├── package.json            # Dependencies
└── README.md               # This file
```

## Database Schema

### Users Table
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL
);
```

### Uniforms Table
```sql
CREATE TABLE uniforms (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  size TEXT NOT NULL,
  price REAL NOT NULL,
  stock INTEGER NOT NULL,
  image TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);
```

### Stock Logs Table
```sql
CREATE TABLE stock_logs (
  id INTEGER PRIMARY KEY,
  uniform_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  date TEXT NOT NULL,
  remarks TEXT,
  FOREIGN KEY (uniform_id) REFERENCES uniforms(id)
);
```

## API Endpoints

### Public Endpoints
- `GET /` – Home page
- `GET /inventory` – Public inventory page
- `GET /details?id={id}` – Product details page
- `GET /api/uniforms` – Get all uniforms (supports filters)
- `GET /api/uniforms/:id` – Get single uniform
- `GET /api/suggestions?query={search}` – Search suggestions

### Admin Endpoints
- `POST /api/auth/login` – Admin login
- `POST /api/auth/logout` – Admin logout
- `GET /api/auth/me` – Verify session
- `GET /api/admin/summary` – Dashboard metrics
- `GET /api/admin/uniforms` – Get all uniforms (admin view)
- `POST /api/admin/uniforms` – Create uniform
- `PUT /api/admin/uniforms/:id` – Update uniform
- `DELETE /api/admin/uniforms/:id` – Delete uniform
- `POST /api/admin/uniforms/:id/stock` – Update stock
- `GET /api/admin/stock-logs` – Get stock movement logs

## Usage

### For Students/Public Users

1. Visit `http://localhost:3000`
2. Click "Browse Inventory" to view all uniforms
3. Use search and filters to find specific items
4. Click "View Details" to see full product information
5. Check stock status and pricing

### For Administrators

1. Navigate to `http://localhost:3000/admin`
2. Login with your credentials (default: admin / admin123)
3. **Dashboard** – View key metrics and recent activity
4. **Manage Inventory** – Add/edit/delete uniforms and update stock
5. **Stock Logs** – Track all inventory movements
6. Click "Print Report" to generate a printable inventory list

## Features Breakdown

### Stock Status Indicators
- **Available** – 6+ items in stock (blue badge)
- **Low Stock** – 1–5 items in stock (orange badge)
- **Out of Stock** – 0 items (red badge)

### Categories
- Uniform
- PE (Physical Education)
- STI Shirt

### Departments
- College
- Senior High

### Sizes
- XS, S, M, L, XL, XXL

## Sample Data

The system comes pre-populated with 8 sample uniform items:
- STI College Type A & B Uniforms
- STI Senior High Type A & B Uniforms
- STI PE Shirt & Jogging Pants
- STI Shirt Classic Blue & Yellow

These are for demonstration purposes and can be modified or deleted.

## Performance

- **Fast Search** – Database indexes on name, category, department
- **Image Optimization** – Local file storage in `/images`
- **Session Persistence** – SQLite session store
- **Low Stock Threshold** – Configurable (default: 5 units)

## Security Features

- **Password Hashing** – bcryptjs with salt rounds
- **Session Management** – HTTP-only cookies
- **SQL Injection Prevention** – Parameterized queries
- **File Upload Validation** – Multer configuration
- **CORS Ready** – Cross-origin headers prepared

## Troubleshooting

### Port Already in Use
If port 3000 is busy:
```bash
set PORT=3001 && npm start
```
Then visit `http://localhost:3001`

### Database Issues
Delete `database/inventory.db` and restart the server to reset:
```bash
rm database/inventory.db
npm start
```

### Module Errors
Reinstall dependencies:
```bash
rm -r node_modules
npm install
npm start
```

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Future Enhancements

- Multi-language support
- Barcode scanning
- Email notifications for low stock
- Advanced reporting & analytics
- Batch import/export
- Two-factor authentication
- Inventory forecasting
- Mobile app


