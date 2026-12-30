# Clinic Management API

A RESTful Clinic Management System built with **Node.js, Express.js,
TypeScript and MySQL**. The application provides role-based access for
patients and doctors, appointment management, medical report uploads and
doctor notes.

## Features

### Authentication

- Patient and doctor registration.
- Secure password hashing using bcrypt.
- JWT-based authentication.
- Role-based authorization.

### Doctors

- Search doctors by specialization.
- View assigned patients with accepted or completed appointments.

### Patients

- View and update personal health profiles.
- Manage date of birth, blood group and allergies.
- Access personal medical reports.

### Appointments

- Request appointments with doctors.
- Accept or reject appointment requests.
- Complete accepted appointments.
- View personal appointment history.
- Email notifications for appointment requests and decisions.

### Doctor Notes

- Doctors can add notes to accepted appointments.
- Patients and assigned doctors can read notes.
- Notes cannot be edited or deleted through the API.
- An appointment requires a doctor note before completion.

### Medical Reports

- Upload PDF, JPG, JPEG and PNG files.
- Maximum upload size: 5 MB.
- Upload one report per request.
- List, download and delete personal reports.
- Patient ownership verification.

## Technology Stack

Technology Purpose

---

Node.js Runtime
Express.js REST API framework
TypeScript Type safety
MySQL 8 Database
mysql2 MySQL connectivity
JWT Authentication
bcryptjs Password hashing
Multer File uploads
Nodemailer Email notifications
Docker Database containerization
Swagger API documentation

## Project Structure

```text
Clinic/
├── src/
│   ├── config/
│   │   └── db.ts
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── doctor.controller.ts
│   │   ├── patient.controller.ts
│   │   ├── appointment.controller.ts
│   │   ├── note.controller.ts
│   │   └── report.controller.ts
│   ├── middleware/
│   │   ├── auth.middleware.ts
│   │   ├── role.middleware.ts
│   │   └── upload.middleware.ts
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── doctor.routes.ts
│   │   ├── patient.routes.ts
│   │   ├── appointment.routes.ts
│   │   ├── note.routes.ts
│   │   └── report.routes.ts
│   ├── services/
│   │   └── email.service.ts
│   └── index.ts
├── uploads/
│   └── reports/
├── schema.sql
├── swagger.yaml
├── docker-compose.yml
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js 20 or later
- npm
- Docker and Docker Compose
- Postman (optional)

## Installation

Clone the repository:

```bash
git clone https://github.com/YOUR_USERNAME/clinic-management-api.git
cd clinic-management-api
```

Install dependencies:

```bash
npm install
```

## Environment Configuration

Create a `.env` file in the project root:

```env
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=clinic_user
DB_PASSWORD=your_mysql_password
DB_NAME=clinic_db

JWT_SECRET=your_secure_jwt_secret

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_gmail_app_password
EMAIL_FROM=your_email@gmail.com
```

Never commit your actual `.env` file or SMTP credentials.

## Database Setup

Start the MySQL database using Docker Compose:

```bash
docker compose up -d
```

If your Docker Compose configuration automatically initializes
`schema.sql`, the database tables will be created during initialization.

Otherwise, import the schema manually:

```bash
docker compose exec -T mysql mysql -u clinic_user -p clinic_db < schema.sql
```

Enter your MySQL password when prompted.

## Run the Application

Start the development server:

```bash
npm run dev
```

The API will be available at:

```text
http://localhost:3000
```

## API Documentation

Swagger UI:

```text
http://localhost:3000/api-docs
```

Import the Postman collection:

```text
Clinic_Management_API.postman_collection.json
```

## API Endpoints

Method Endpoint Description

---

POST `/api/auth/register` Register patient or doctor \
POST `/api/auth/login` Authenticate user\
GET `/api/doctors` Search doctors\
GET `/api/patients/me` Get patient profile\
PUT `/api/patients/me` Update patient profile\
GET `/api/patients/:patientId` Doctor views authorized patient\
POST `/api/appointments` Request appointment\
GET `/api/appointments` List own appointments\
PATCH `/api/appointments/:id/status` Update appointment status\
POST `/api/notes/:appointmentId` Add doctor note\
GET `/api/notes/:appointmentId` Read doctor note\
POST `/api/reports` Upload medical report\
GET `/api/reports` List medical reports\
GET `/api/reports/:id/download` Download medical report\
DELETE `/api/reports/:id` Delete medical report\

## Authentication

Protected endpoints require a JWT Bearer token.

```text
Authorization: Bearer YOUR_JWT_TOKEN
```

Patients and doctors have separate permissions. Access to patient health
information and medical reports is restricted according to ownership and
appointment authorization.

## Appointment Status Flow

```text
REQUESTED
    |
    | Doctor accepts
    v
ACCEPTED
    |
    | Doctor adds note
    | Doctor completes
    v
COMPLETED
```

A doctor can also reject a requested appointment:

```text
REQUESTED → REJECTED
```

## Medical Report Storage

Medical reports are stored in the local `uploads/reports/` directory.
Only the owning patient can access or delete their reports through the
API.

For production deployments, persistent or private object storage should
be configured.

## Email Notifications

Nodemailer is used for email notifications:

- New appointment requests notify doctors.
- Accepted appointment requests notify patients.
- Rejected appointment requests notify patients.

Email delivery failures do not roll back successful appointment database
operations.

## License

This project was developed as a Clinic Management API selection
assignment.
