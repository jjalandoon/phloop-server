# MongoDB Setup Guide for PH Loop

This guide will help you set up MongoDB for the PH Loop project.

## Table of Contents
- [Prerequisites](#prerequisites)
- [MongoDB Installation Options](#mongodb-installation-options)
- [Configuration](#configuration)
- [Database Initialization](#database-initialization)
- [Verifying Setup](#verifying-setup)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

- Node.js 20+ installed
- npm or yarn package manager
- MongoDB instance (local or cloud)

---

## MongoDB Installation Options

### Option 1: MongoDB Atlas (Cloud - Recommended for Production)

1. **Create a Free MongoDB Atlas Account**
   - Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
   - Click "Try Free" and sign up

2. **Create a Cluster**
   - Choose "Shared" (free tier)
   - Select your cloud provider and region
   - Click "Create Cluster"

3. **Create Database User**
   - Go to "Database Access"
   - Click "Add New Database User"
   - Choose "Password" authentication
   - Set username and password (remember these!)
   - Grant "Read and write to any database" privilege

4. **Whitelist IP Address**
   - Go to "Network Access"
   - Click "Add IP Address"
   - For development: Click "Allow Access from Anywhere" (0.0.0.0/0)
   - For production: Add your server's IP address

5. **Get Connection String**
   - Go to "Database" → "Connect"
   - Choose "Connect your application"
   - Copy the connection string
   - Replace `<password>` with your database user password
   - Example: `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/phloop`

### Option 2: Local MongoDB Installation

#### macOS (using Homebrew)
```bash
# Install MongoDB
brew tap mongodb/brew
brew install mongodb-community

# Start MongoDB
brew services start mongodb-community

# Connection string: mongodb://localhost:27017/phloop
```

#### Ubuntu/Debian
```bash
# Import MongoDB public GPG key
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -

# Add MongoDB repository
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

# Update and install
sudo apt-get update
sudo apt-get install -y mongodb-org

# Start MongoDB
sudo systemctl start mongod
sudo systemctl enable mongod

# Connection string: mongodb://localhost:27017/phloop
```

#### Windows
1. Download MongoDB Community Server from [MongoDB Download Center](https://www.mongodb.com/try/download/community)
2. Run the installer (.msi file)
3. Choose "Complete" installation
4. Install as a service (recommended)
5. Connection string: `mongodb://localhost:27017/phloop`

### Option 3: Docker

```bash
# Run MongoDB in Docker
docker run -d \
  --name mongodb \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=admin \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  -e MONGO_INITDB_DATABASE=phloop \
  -v mongodb_data:/data/db \
  mongo:latest

# Connection string: mongodb://admin:password@localhost:27017/phloop?authSource=admin
```

---

## Configuration

### 1. Update Environment Variables

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Edit `.env` and set your MongoDB connection string:

```env
# For MongoDB Atlas
MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/phloop
MONGODB_DATABASE=phloop

# For local MongoDB
MONGODB_URI=mongodb://localhost:27017/phloop
MONGODB_DATABASE=phloop

# For Docker MongoDB
MONGODB_URI=mongodb://admin:password@localhost:27017/phloop?authSource=admin
MONGODB_DATABASE=phloop
```

### 2. Install Dependencies

```bash
npm install
```

The MongoDB driver is already included via `@fastify/mongodb`.

---

## Database Initialization

### 1. Start the Server

```bash
npm run dev
```

The server will:
- Connect to MongoDB automatically
- Create indexes for optimal performance
- Log connection status

You should see:
```
MongoDB connected successfully
Database indexes created successfully
```

### 2. Seed Sample Checkpoints (Optional)

Populate the database with sample Philippine landmarks:

```bash
# Build the project first
npm run build

# Run the seed script
node dist/scripts/seed-checkpoints.js
```

This will insert 10 famous Philippine locations as checkpoints.

---

## Verifying Setup

### 1. Check Database Connection

Test the health endpoint:
```bash
curl http://localhost:3000/health
```

### 2. Verify Collections

List MongoDB collections:
```bash
# Using MongoDB Shell (if installed locally)
mongosh
use phloop
show collections

# Should show:
# - checkpoints
# - vote_history
# - route_progress
# - vote_statistics
```

### 3. Verify Indexes

```bash
# In MongoDB Shell
db.checkpoints.getIndexes()
db.vote_history.getIndexes()
db.route_progress.getIndexes()
```

### 4. Test API Endpoints

```bash
# Get checkpoints
curl http://localhost:3000/checkpoints

# Get vote history
curl http://localhost:3000/history

# Get routes
curl http://localhost:3000/routes
```

---

## MongoDB Compass (GUI Tool)

For easier database management, install MongoDB Compass:

1. Download from [MongoDB Compass](https://www.mongodb.com/try/download/compass)
2. Install and open
3. Connect using your connection string
4. Browse collections, run queries, and analyze data visually

---

## Troubleshooting

### Connection Issues

**Problem:** `MongoDB connection error`

**Solutions:**
- Verify MongoDB is running: `brew services list` (macOS) or `sudo systemctl status mongod` (Linux)
- Check connection string format
- For Atlas: Verify IP whitelist and credentials
- Check firewall settings

### Authentication Errors

**Problem:** `Authentication failed`

**Solutions:**
- Verify username and password in connection string
- For Atlas: Check database user permissions
- URL encode special characters in password

### Network Timeout

**Problem:** `Server selection timed out`

**Solutions:**
- Check internet connection (for Atlas)
- Verify MongoDB is running locally
- Check port 27017 is not blocked by firewall

### Import Errors

**Problem:** `Cannot find module '@fastify/mongodb'`

**Solution:**
```bash
npm install @fastify/mongodb
```

### Index Creation Fails

**Problem:** `Failed to create database indexes`

**Solutions:**
- Check MongoDB version (7.0+ recommended)
- Ensure user has write permissions
- Drop existing indexes if conflicting:
  ```javascript
  db.checkpoints.dropIndexes()
  ```

---

## Useful MongoDB Commands

### Via MongoDB Shell (mongosh)

```javascript
// Switch to phloop database
use phloop

// Count documents
db.checkpoints.countDocuments()
db.vote_history.countDocuments()

// Find checkpoints
db.checkpoints.find().pretty()

// Find nearest checkpoint (example)
db.checkpoints.find({
  location: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [120.9842, 14.5995]
      },
      $maxDistance: 10000
    }
  }
}).limit(1)

// View recent vote history
db.vote_history.find().sort({ cycleStartTime: -1 }).limit(10)

// Clear a collection (careful!)
db.checkpoints.deleteMany({})
```

### Backup and Restore

```bash
# Backup database
mongodump --uri="mongodb://localhost:27017/phloop" --out=./backup

# Restore database
mongorestore --uri="mongodb://localhost:27017/phloop" ./backup/phloop
```

---

## Next Steps

1. Read [MONGODB_SCHEMA.md](./MONGODB_SCHEMA.md) for detailed schema documentation
2. Read [API_ENDPOINTS.md](./API_ENDPOINTS.md) for API usage
3. Read [MAPLIBRE_INTEGRATION.md](./MAPLIBRE_INTEGRATION.md) for frontend integration
4. Start building your PH Loop application!

---

## Additional Resources

- [MongoDB Manual](https://docs.mongodb.com/manual/)
- [MongoDB Node.js Driver](https://mongodb.github.io/node-mongodb-native/)
- [Fastify MongoDB Plugin](https://github.com/fastify/fastify-mongodb)
- [GeoJSON Specification](https://datatracker.ietf.org/doc/html/rfc7946)
- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)
