# User Roles Setup Guide

This guide explains how to set up and use the user roles system for the Banking Station application.

## Overview

The user roles system includes:
- A `user_roles` table to define different roles and their permissions
- A `role_id` column in the `users` table to assign roles to users
- A Next.js API route to create new user roles
- Migration scripts to update the database schema

## Database Schema

### User Roles Table
```sql
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    permissions JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Default Roles
The system includes these default roles:
- **customer**: Regular banking customer with standard access
- **admin**: System administrator with full access
- **manager**: Branch manager with elevated access
- **teller**: Bank teller with limited administrative access
- **auditor**: Auditor with read-only access to all data

## Migration Instructions

### 1. Run All Pending Migrations

To run all pending database migrations:

```bash
cd backend
npm run migrate:run
```

### 2. Check Migration Status

To see which migrations have been run and which are pending:

```bash
cd backend
npm run migrate:status
```

### 3. Run Full Database Setup

If you want to run the complete database setup (including the main schema):

```bash
cd backend
npm run migrate
```

## API Usage

### Create a New User Role

**Endpoint**: `POST /api/user-roles`

**Headers**:
```
Content-Type: application/json
```

**Request Body**:
```json
{
  "name": "support_agent",
  "display_name": "Support Agent",
  "description": "Customer support agent with limited access",
  "permissions": [
    "view_accounts",
    "view_transactions",
    "manage_user_profiles"
  ]
}
```

**Response (Success - 201)**:
```json
{
  "success": true,
  "message": "User role created successfully",
  "data": {
    "role": {
      "id": "123e4567-e89b-12d3-a456-426614174000",
      "name": "support_agent",
      "display_name": "Support Agent",
      "description": "Customer support agent with limited access",
      "permissions": ["view_accounts", "view_transactions", "manage_user_profiles"],
      "is_active": true,
      "created_at": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

**Response (Validation Error - 400)**:
```json
{
  "success": false,
  "message": "Validation failed",
  "details": [
    {
      "field": "name",
      "message": "\"name\" must only contain lowercase letters and underscores"
    }
  ],
  "error": "VALIDATION_ERROR"
}
```

**Response (Duplicate Role - 409)**:
```json
{
  "success": false,
  "message": "Role 'admin' already exists",
  "error": "ROLE_EXISTS"
}
```

### Validation Rules

- **name**: 2-50 characters, lowercase letters and underscores only, unique
- **display_name**: 2-100 characters, required
- **description**: Optional, maximum 500 characters
- **permissions**: Optional array of permission strings

## Environment Setup

Make sure your `.env` file contains the database connection:

```env
NEON_DATABASE_URL=postgresql://username:password@host/database?sslmode=require
```

## Testing the API

### Using curl

```bash
curl -X POST http://localhost:3000/api/user-roles \
  -H "Content-Type: application/json" \
  -d '{
    "name": "test_role",
    "display_name": "Test Role",
    "description": "A test role for verification",
    "permissions": ["view_accounts", "view_transactions"]
  }'
```

### Using JavaScript/Node.js

```javascript
const response = await fetch('/api/user-roles', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    name: 'test_role',
    display_name: 'Test Role',
    description: 'A test role for verification',
    permissions: ['view_accounts', 'view_transactions']
  })
});

const result = await response.json();
console.log(result);
```

## Security Considerations

1. **Authentication**: In production, this endpoint should be protected with authentication middleware
2. **Authorization**: Only users with appropriate permissions (e.g., admins) should be able to create roles
3. **Input Validation**: The API includes comprehensive input validation using Joi
4. **Audit Logging**: All role creation actions are logged to the `audit_logs` table
5. **Error Handling**: The API handles errors gracefully and doesn't expose sensitive information

## Troubleshooting

### Migration Issues

If migrations fail:
1. Check your database connection in the `.env` file
2. Ensure you have the necessary permissions on the database
3. Run `npm run migrate:status` to see the current state

### API Issues

If the API returns errors:
1. Check the request body matches the validation schema
2. Ensure the database schema is up to date by running migrations
3. Check the server logs for detailed error information

### Database Connection Issues

1. Verify the `NEON_DATABASE_URL` is correct
2. Check if the database server is accessible
3. Ensure SSL settings are correct for your database provider

## Next Steps

1. Run the migrations to set up the database schema
2. Test the API endpoint with different role configurations
3. Implement authentication and authorization middleware
4. Create additional API endpoints for managing roles (list, update, delete)
5. Add role-based access control to existing endpoints
