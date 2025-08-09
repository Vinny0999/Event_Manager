# Event Management System

A full-stack web application for managing events, built with Angular and Node.js.

## Features

- User Authentication and Authorization
- Event Creation and Management
- Category Management
- Ticket Booking System
- Admin Dashboard
- Responsive Design

## Tech Stack

### Frontend
- Angular 16+
- Angular Material UI
- TypeScript
- SCSS

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose ODM

## Prerequisites

- Node.js (v14 or higher)
- MongoDB (v4 or higher)
- Angular CLI

## Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd event-management-system
```

2. Install Backend Dependencies:
```bash
cd backend
npm install
```

3. Set up Environment Variables:
- Copy `.env.example` to `.env`
- Update the variables as needed

4. Seed the Database:
```bash
node seed.js
```

5. Install Frontend Dependencies:
```bash
cd ../frontend
npm install
```

## Running the Application

1. Start the Backend Server:
```bash
cd backend
npm start
```
The server will run on http://localhost:3000

2. Start the Frontend Development Server:
```bash
cd frontend
ng serve
```
The application will be available at http://localhost:4200

## Default Admin Credentials

- Email: admin@eventmanager.com
- Password: Admin123!

## API Documentation

The API endpoints are organized into the following routes:

- `/api/auth` - Authentication routes
- `/api/events` - Event management
- `/api/categories` - Category management
- `/api/tickets` - Ticket booking
- `/api/users` - User management
- `/api/admin` - Admin operations

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.