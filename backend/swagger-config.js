const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Santuary API',
      version: '2.0.0',
      description: `
        ## Overview
        The Santuary API provides comprehensive banking services including authentication, 
        account management, transactions, investments, loans, and more.
        
        ## Authentication
        This API uses JWT (JSON Web Token) authentication. Include the token in the Authorization header:
        \`Authorization: Bearer <your-jwt-token>\`
        
        ## Rate Limiting
        - Global: 100 requests per 15 minutes
        - Authentication: 5 requests per 15 minutes
        - Authenticated API: 1000 requests per 15 minutes
        
        ## Error Handling
        All errors follow a consistent format:
        \`\`\`json
        {
          "success": false,
          "message": "Error description",
          "error": "ERROR_CODE",
          "requestId": "unique-request-id"
        }
        \`\`\`
        
        ## Pagination
        List endpoints support pagination via query parameters:
        - \`page\`: Page number (default: 1)
        - \`limit\`: Items per page (default: 20, max: 100)
        - \`sort\`: Sort field
        - \`order\`: Sort order (asc/desc)
      `,
      contact: {
        name: 'API Support',
        email: 'api-support@Santuary.com',
        url: 'https://Santuary.com/support'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      },
      termsOfService: 'https://Santuary.com/terms',
      version: '2.0.0'
    },
    servers: [
      {
        url: process.env.NODE_ENV === 'production' 
          ? 'https://api.Santuary.com' 
          : `http://localhost:${process.env.PORT || 5000}`,
        description: process.env.NODE_ENV === 'production' ? 'Production server' : 'Development server'
      },
      {
        url: 'https://staging-api.Santuary.com',
        description: 'Staging server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT access token obtained from /api/auth/login'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          required: ['success', 'message'],
          properties: {
            success: {
              type: 'boolean',
              example: false,
              description: 'Always false for errors'
            },
            message: {
              type: 'string',
              example: 'Error description',
              description: 'Human-readable error message'
            },
            error: {
              type: 'string',
              example: 'ERROR_CODE',
              description: 'Machine-readable error code'
            },
            details: {
              type: 'object',
              description: 'Additional error details (varies by error type)'
            },
            requestId: {
              type: 'string',
              example: 'req_123456789',
              description: 'Unique request identifier for debugging'
            }
          }
        },
        Success: {
          type: 'object',
          required: ['success', 'message'],
          properties: {
            success: {
              type: 'boolean',
              example: true,
              description: 'Always true for successful responses'
            },
            message: {
              type: 'string',
              example: 'Operation successful',
              description: 'Success message'
            },
            data: {
              type: 'object',
              description: 'Response data (varies by endpoint)'
            },
            meta: {
              type: 'object',
              properties: {
                pagination: {
                  $ref: '#/components/schemas/Pagination'
                },
                timestamp: {
                  type: 'string',
                  format: 'date-time',
                  example: '2024-01-15T10:30:00.000Z'
                }
              }
            }
          }
        },
        Pagination: {
          type: 'object',
          properties: {
            page: {
              type: 'integer',
              example: 1,
              description: 'Current page number'
            },
            limit: {
              type: 'integer',
              example: 20,
              description: 'Items per page'
            },
            total: {
              type: 'integer',
              example: 150,
              description: 'Total number of items'
            },
            totalPages: {
              type: 'integer',
              example: 8,
              description: 'Total number of pages'
            },
            hasNext: {
              type: 'boolean',
              example: true,
              description: 'Whether there are more pages'
            },
            hasPrev: {
              type: 'boolean',
              example: false,
              description: 'Whether there are previous pages'
            }
          }
        },
        User: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
              description: 'Unique user identifier'
            },
            email: {
              type: 'string',
              format: 'email',
              example: 'user@example.com',
              description: 'User email address'
            },
            firstName: {
              type: 'string',
              example: 'John',
              description: 'User first name'
            },
            lastName: {
              type: 'string',
              example: 'Doe',
              description: 'User last name'
            },
            phone: {
              type: 'string',
              example: '+1234567890',
              description: 'User phone number'
            },
            isActive: {
              type: 'boolean',
              example: true,
              description: 'Whether the user account is active'
            },
            isVerified: {
              type: 'boolean',
              example: true,
              description: 'Whether the user account is verified'
            },
            role: {
              type: 'string',
              example: 'customer',
              description: 'User role'
            },
            permissions: {
              type: 'array',
              items: {
                type: 'string'
              },
              example: ['view_accounts', 'view_transactions'],
              description: 'User permissions'
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
              description: 'Account creation timestamp'
            },
            lastLogin: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-15T10:30:00.000Z',
              description: 'Last login timestamp'
            }
          }
        },
        Account: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000'
            },
            accountNumber: {
              type: 'string',
              example: 'BS12345678',
              description: 'Account number'
            },
            routingNumber: {
              type: 'string',
              example: '123456789',
              description: 'Routing number'
            },
            nickname: {
              type: 'string',
              example: 'My Checking Account',
              description: 'Account nickname'
            },
            balance: {
              type: 'string',
              example: '1250.50',
              description: 'Current balance'
            },
            availableBalance: {
              type: 'string',
              example: '1200.50',
              description: 'Available balance'
            },
            status: {
              type: 'string',
              enum: ['active', 'frozen', 'closed'],
              example: 'active',
              description: 'Account status'
            },
            isPrimary: {
              type: 'boolean',
              example: false,
              description: 'Whether this is the primary account'
            },
            accountType: {
              type: 'object',
              properties: {
                id: {
                  type: 'string',
                  format: 'uuid'
                },
                name: {
                  type: 'string',
                  example: 'Checking Account'
                },
                code: {
                  type: 'string',
                  example: 'CHECKING'
                }
              }
            },
            createdAt: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        Transaction: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid'
            },
            amount: {
              type: 'string',
              example: '100.00',
              description: 'Transaction amount'
            },
            currency: {
              type: 'string',
              example: 'USD',
              description: 'Currency code'
            },
            type: {
              type: 'string',
              enum: ['deposit', 'withdrawal', 'transfer', 'payment', 'fee'],
              example: 'transfer'
            },
            description: {
              type: 'string',
              example: 'Transfer to savings'
            },
            status: {
              type: 'string',
              enum: ['pending', 'completed', 'failed', 'cancelled'],
              example: 'completed'
            },
            referenceNumber: {
              type: 'string',
              example: 'TXN123456789',
              description: 'Transaction reference number'
            },
            fromAccount: {
              $ref: '#/components/schemas/Account'
            },
            toAccount: {
              $ref: '#/components/schemas/Account'
            },
            createdAt: {
              type: 'string',
              format: 'date-time'
            },
            completedAt: {
              type: 'string',
              format: 'date-time'
            }
          }
        },
        Tokens: {
          type: 'object',
          required: ['accessToken', 'refreshToken'],
          properties: {
            accessToken: {
              type: 'string',
              example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
              description: 'JWT access token (15 minutes expiry)'
            },
            refreshToken: {
              type: 'string',
              example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
              description: 'JWT refresh token (7 days expiry)'
            },
            expiresIn: {
              type: 'string',
              example: '15m',
              description: 'Access token expiry time'
            }
          }
        },
        LoginRequest: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              example: 'user@example.com',
              description: 'User email address'
            },
            password: {
              type: 'string',
              format: 'password',
              minLength: 6,
              example: 'password123',
              description: 'User password'
            },
            deviceInfo: {
              type: 'object',
              description: 'Device information for tracking',
              properties: {
                platform: {
                  type: 'string',
                  example: 'web'
                },
                browser: {
                  type: 'string',
                  example: 'chrome'
                },
                os: {
                  type: 'string',
                  example: 'Windows'
                }
              }
            },
            rememberMe: {
              type: 'boolean',
              example: false,
              description: 'Extend session duration'
            }
          }
        },
        RegisterRequest: {
          type: 'object',
          required: ['email', 'password', 'firstName', 'lastName'],
          properties: {
            email: {
              type: 'string',
              format: 'email',
              example: 'newuser@example.com'
            },
            password: {
              type: 'string',
              format: 'password',
              minLength: 8,
              example: 'SecurePass123!'
            },
            firstName: {
              type: 'string',
              minLength: 2,
              maxLength: 100,
              example: 'John'
            },
            lastName: {
              type: 'string',
              minLength: 2,
              maxLength: 100,
              example: 'Doe'
            },
            phone: {
              type: 'string',
              example: '+1234567890'
            },
            dateOfBirth: {
              type: 'string',
              format: 'date',
              example: '1990-01-15'
            },
            ssnLast4: {
              type: 'string',
              pattern: '^\\d{4}$',
              example: '1234',
              description: 'Last 4 digits of SSN'
            },
            address: {
              type: 'object',
              properties: {
                line1: {
                  type: 'string',
                  example: '123 Main St'
                },
                line2: {
                  type: 'string',
                  example: 'Apt 4B'
                },
                city: {
                  type: 'string',
                  example: 'New York'
                },
                state: {
                  type: 'string',
                  example: 'NY'
                },
                zipCode: {
                  type: 'string',
                  example: '10001'
                },
                country: {
                  type: 'string',
                  example: 'USA'
                }
              }
            }
          }
        }
      },
      responses: {
        UnauthorizedError: {
          description: 'Authentication failed',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error'
              },
              examples: {
                tokenRequired: {
                  summary: 'Token required',
                  value: {
                    success: false,
                    message: 'Access token required',
                    error: 'TOKEN_REQUIRED',
                    requestId: 'req_123456789'
                  }
                },
                tokenExpired: {
                  summary: 'Token expired',
                  value: {
                    success: false,
                    message: 'Access token expired',
                    error: 'TOKEN_EXPIRED',
                    requestId: 'req_123456789'
                  }
                },
                invalidToken: {
                  summary: 'Invalid token',
                  value: {
                    success: false,
                    message: 'Invalid access token',
                    error: 'INVALID_TOKEN',
                    requestId: 'req_123456789'
                  }
                }
              }
            }
          }
        },
        ForbiddenError: {
          description: 'Insufficient permissions',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error'
              },
              example: {
                success: false,
                message: 'Insufficient permissions',
                error: 'INSUFFICIENT_PERMISSIONS',
                required: ['admin_access'],
                userPermissions: ['view_accounts'],
                requestId: 'req_123456789'
              }
            }
          }
        },
        NotFoundError: {
          description: 'Resource not found',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error'
              },
              example: {
                success: false,
                message: 'Account not found',
                error: 'ACCOUNT_NOT_FOUND',
                requestId: 'req_123456789'
              }
            }
          }
        },
        ValidationError: {
          description: 'Validation failed',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error'
              },
              example: {
                success: false,
                message: 'Validation failed',
                error: 'VALIDATION_ERROR',
                details: [
                  {
                    field: 'email',
                    message: 'Email is required'
                  },
                  {
                    field: 'password',
                    message: 'Password must be at least 8 characters'
                  }
                ],
                requestId: 'req_123456789'
              }
            }
          }
        },
        RateLimitError: {
          description: 'Rate limit exceeded',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error'
              },
              example: {
                success: false,
                message: 'Too many requests, please try again later',
                error: 'RATE_LIMIT_EXCEEDED',
                retryAfter: 900,
                requestId: 'req_123456789'
              }
            }
          }
        }
      }
    },
    security: [
      {
        bearerAuth: []
      }
    ],
    tags: [
      {
        name: 'Authentication',
        description: 'User authentication and authorization endpoints'
      },
      {
        name: 'Users',
        description: 'User management endpoints'
      },
      {
        name: 'Accounts',
        description: 'Account management endpoints'
      },
      {
        name: 'Transactions',
        description: 'Transaction management endpoints'
      },
      {
        name: 'Cards',
        description: 'Debit/credit card management endpoints'
      },
      {
        name: 'Investments',
        description: 'Investment portfolio management endpoints'
      },
      {
        name: 'Loans',
        description: 'Loan management endpoints'
      },
      {
        name: 'Bills',
        description: 'Bill payment management endpoints'
      },
      {
        name: 'Notifications',
        description: 'Notification management endpoints'
      },
      {
        name: 'Rates',
        description: 'Interest rates and financial rates endpoints'
      }
    ]
  },
  apis: [
    './routes/*.js',
    './server-enhanced.js',
    './services/*.js'
  ]
};

const specs = swaggerJsdoc(options);

module.exports = specs;
