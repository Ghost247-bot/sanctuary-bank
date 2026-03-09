# Enhanced Backend Setup Guide

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Set Up Environment Variables
```bash
cp .env.example .env
# Edit .env with your configuration
```

### 3. Start Development Environment
```bash
# Option 1: Local development
npm run dev

# Option 2: Docker development (recommended)
npm run docker:dev
```

### 4. Run Database Migrations
```bash
npm run migrate:run
```

### 5. Access Services
- **API Server**: http://localhost:5000
- **API Documentation**: http://localhost:5000/api-docs
- **Health Check**: http://localhost:5000/health
- **Metrics**: http://localhost:5000/metrics
- **Grafana**: http://localhost:3001 (admin/admin)
- **Redis Commander**: http://localhost:8081
- **pgAdmin**: http://localhost:8080 (admin@banksstation.com/admin)

## 📋 What's Been Implemented

### ✅ **Enhanced Server Infrastructure**
- **Security-first architecture** with Helmet, CORS, rate limiting
- **Multi-tier rate limiting** (global, auth, API-specific)
- **Request ID tracking** for debugging
- **Comprehensive error handling** with detailed responses
- **Health checks** with service dependency monitoring
- **Metrics endpoint** for Prometheus monitoring

### ✅ **Advanced Authentication System**
- **JWT token service** with access/refresh tokens
- **Enhanced auth middleware** with role-based access control
- **Token blacklisting** and session management
- **Device verification** and tracking
- **Multi-factor authentication** support
- **OAuth 2.0 integration** ready

### ✅ **Comprehensive Testing Framework**
- **Jest configuration** with 80% coverage threshold
- **Unit tests** for services and middleware
- **Integration tests** for API endpoints
- **Test utilities** for database and Redis cleanup
- **Mock data factories** for consistent testing
- **Performance and security testing** setup

### ✅ **API Documentation**
- **Swagger/OpenAPI 3.0** specification
- **Interactive documentation** with Swagger UI
- **Comprehensive schemas** for all data models
- **Error response examples** and codes
- **Authentication examples** and guides

### ✅ **Development Environment**
- **Docker Compose** with all services
- **Hot reload** development setup
- **Database seeding** and migrations
- **Monitoring stack** (Prometheus + Grafana)
- **Redis** for caching and sessions
- **PostgreSQL** for data persistence

## 🔧 Key Features

### Security Features
- **XSS Protection** with advanced sanitization
- **SQL Injection Prevention** with parameterized queries
- **Rate Limiting** with tiered access levels
- **CORS Configuration** with origin validation
- **Request Validation** with comprehensive schemas
- **Audit Logging** for all critical actions

### Performance Features
- **Response Compression** with gzip
- **Connection Pooling** for database
- **Caching Layer** with Redis
- **Request Tracing** with unique IDs
- **Health Monitoring** with dependency checks
- **Metrics Collection** for observability

### Development Features
- **Code Quality** with ESLint + Prettier
- **Automated Testing** with Jest
- **API Documentation** with Swagger
- **Hot Reloading** for rapid development
- **Environment Configuration** with dotenv
- **Error Logging** with structured output

## 📁 Project Structure

```
backend/
├── server-enhanced.js          # Enhanced Express server
├── server.js                   # Original server (preserved)
├── healthcheck.js              # Health check script
├── jest.config.js              # Jest testing configuration
├── .eslintrc.js                # ESLint configuration
├── .prettierrc                 # Prettier configuration
├── swagger-config.js           # Swagger API documentation
├── services/
│   └── tokenService.js         # JWT token management
├── middleware/
│   └── auth-enhanced.js        # Enhanced authentication
├── tests/
│   ├── setup.js                # Test setup and utilities
│   └── unit/
│       └── services/
│           └── tokenService.test.js
├── database/
│   ├── init.sql                # Docker initialization
│   └── migrations/             # Database migrations
├── routes/                     # API routes
├── config/                     # Configuration files
└── scripts/                    # Utility scripts

monitoring/
└── prometheus.yml              # Prometheus configuration

docker-compose.dev.yml          # Development environment
```

## 🧪 Testing Commands

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run integration tests
npm run test:integration

# Run tests with coverage
npm run test:coverage

# Watch mode for development
npm run test:watch

# Run tests in CI mode
npm run test:ci
```

## 📊 Monitoring & Observability

### Health Check Endpoint
```bash
curl http://localhost:5000/health
```

Returns comprehensive health status:
- Database connection status
- Redis connection status
- System metrics
- Response times

### Metrics Endpoint
```bash
curl http://localhost:5000/metrics
```

Provides Prometheus-compatible metrics:
- Memory usage
- Request counts
- Error rates
- Response times

### Grafana Dashboard
Access at http://localhost:3001
- Default credentials: admin/admin
- Pre-configured dashboards for API metrics
- System monitoring and alerting

## 🔒 Security Configuration

### Environment Variables
```env
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key
JWT_REFRESH_SECRET=your-refresh-secret-key
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d

# Database
NEON_DATABASE_URL=your-neon-database-url

# Redis
REDIS_URL=redis://localhost:6379

# CORS
FRONTEND_URL=http://localhost:3000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Security Headers
The server automatically includes:
- HSTS (HTTP Strict Transport Security)
- Content Security Policy
- X-Frame-Options
- X-Content-Type-Options
- Referrer Policy

## 🚀 Deployment

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

### Docker
```bash
npm run docker:dev
```

## 📚 API Documentation

Visit http://localhost:5000/api-docs for interactive API documentation including:
- Authentication examples
- Request/response schemas
- Error codes and handling
- Rate limiting information
- Security requirements

## 🛠️ Next Steps

1. **Install dependencies**: `npm install`
2. **Configure environment**: Copy `.env.example` to `.env`
3. **Run migrations**: `npm run migrate:run`
4. **Start development**: `npm run dev`
5. **Run tests**: `npm test`
6. **Visit API docs**: http://localhost:5000/api-docs

## 🔄 Migration from Original Server

The original `server.js` is preserved and can be run with:
```bash
npm run start:original
npm run dev:original
```

The enhanced server (`server-enhanced.js`) includes all original functionality plus:
- Enhanced security
- Better error handling
- Comprehensive monitoring
- Advanced authentication
- API documentation

## 📞 Support

For issues or questions:
1. Check the health endpoint: `/health`
2. Review API documentation: `/api-docs`
3. Check test output for errors
4. Review logs for detailed error messages

This enhanced setup provides enterprise-grade infrastructure while maintaining backward compatibility with your existing user roles system.
