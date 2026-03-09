# Vercel Deployment Guide - Sanctuary Banking App

This guide will walk you through deploying the Sanctuary Banking application to Vercel.

## 📋 Prerequisites

- Vercel account (free tier works)
- GitHub/GitLab/Bitbucket repository with your code
- Neon PostgreSQL database (or any PostgreSQL database)
- Environment variables ready

---

## 🚀 Quick Deployment Steps

### 1. Prepare Your Repository

Ensure your repository includes:
- ✅ `vercel.json` (configuration file)
- ✅ `.vercelignore` (files to exclude)
- ✅ `api/index.js` (serverless function entry)
- ✅ `backend/vercel-entry.js` (backend API handler)

### 2. Connect to Vercel

1. Go to [vercel.com](https://vercel.com)
2. Click **"Add New Project"**
3. Import your Git repository
4. Select the repository containing this banking app

### 3. Configure Build Settings

Vercel should auto-detect the settings, but verify:

```
Framework Preset: Create React App
Build Command: npm run vercel-build
Output Directory: build
Install Command: npm install
```

### 4. Set Environment Variables

In Vercel Dashboard → Project Settings → Environment Variables, add:

#### Required Variables:

```bash
# Database
NEON_DATABASE_URL=postgresql://user:password@host/database?sslmode=require

# JWT Authentication
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters-long
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# Server
NODE_ENV=production
PORT=5000
FRONTEND_URL=https://your-app.vercel.app
```

#### Optional Variables:

```bash
# Email (if using email features)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=noreply@sanctuary.bank

# Redis (if using caching)
REDIS_URL=redis://your-redis-url

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Security
BCRYPT_ROUNDS=10
SESSION_SECRET=your-session-secret-change-this
```

### 5. Deploy

1. Click **"Deploy"**
2. Wait for build to complete (2-5 minutes)
3. Your app will be live at `https://your-app.vercel.app`

---

## 🔧 Post-Deployment Configuration

### Update CORS Settings

After deployment, update `FRONTEND_URL` environment variable with your actual Vercel URL:

```bash
FRONTEND_URL=https://your-actual-app.vercel.app
```

Redeploy to apply changes.

### Update Frontend API Calls

The app is configured to use relative URLs (`/api/*`), which will automatically route to your serverless functions. No changes needed if using the provided configuration.

### Database Setup

Ensure your Neon database has:
1. All required tables created (run migrations)
2. At least one admin user for initial access
3. Account types configured
4. Proper indexes for performance

---

## 📁 Project Structure for Vercel

```
Banking station/
├── api/
│   └── index.js              # Vercel serverless function entry
├── backend/
│   ├── vercel-entry.js       # Serverless-compatible backend
│   ├── routes/               # API routes
│   ├── middleware/           # Auth, validation, etc.
│   ├── config/               # Database config
│   └── services/             # Business logic
├── src/                      # React frontend source
├── public/                   # Static assets
├── build/                    # Production build (auto-generated)
├── vercel.json              # Vercel configuration
├── .vercelignore            # Files to exclude from deployment
└── package.json             # Dependencies and scripts
```

---

## 🔒 Security Checklist

Before going live:

- [ ] Change all default secrets (JWT_SECRET, SESSION_SECRET)
- [ ] Use strong database password
- [ ] Enable SSL/TLS for database connection
- [ ] Set `NODE_ENV=production`
- [ ] Review CORS settings (restrict to your domain)
- [ ] Enable rate limiting
- [ ] Set up proper error logging
- [ ] Review admin user permissions
- [ ] Test authentication flows
- [ ] Verify all API endpoints require proper auth

---

## 🐛 Troubleshooting

### Build Fails

**Error: "Module not found"**
- Check that all dependencies are in `package.json`
- Run `npm install` locally to verify
- Check `backend/package.json` for backend dependencies

**Error: "Build exceeded maximum duration"**
- Optimize build by removing unused dependencies
- Check `.vercelignore` to exclude unnecessary files

### API Routes Not Working

**404 on `/api/*` endpoints**
- Verify `vercel.json` routes configuration
- Check `api/index.js` exports the app correctly
- Ensure `backend/vercel-entry.js` exists

**500 Internal Server Error**
- Check Vercel function logs (Dashboard → Deployments → Function Logs)
- Verify environment variables are set correctly
- Check database connection string

### Database Connection Issues

**Error: "Connection timeout"**
- Verify `NEON_DATABASE_URL` is correct
- Ensure database allows connections from Vercel IPs
- Check SSL mode is set to `require` or `verify-full`

### CORS Errors

**Error: "CORS policy blocked"**
- Set `FRONTEND_URL` to your Vercel domain
- Check CORS configuration in `backend/vercel-entry.js`
- Redeploy after updating environment variables

---

## 📊 Monitoring & Logs

### View Logs

1. Go to Vercel Dashboard
2. Select your project
3. Click on **Deployments**
4. Click on a deployment
5. View **Function Logs** tab

### Performance Monitoring

Vercel provides built-in analytics:
- Go to **Analytics** tab in your project
- Monitor response times, errors, and traffic

---

## 🔄 Continuous Deployment

Vercel automatically deploys when you push to your repository:

- **Production**: Push to `main` or `master` branch
- **Preview**: Push to any other branch (creates preview URL)

### Manual Deployment

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel --prod
```

---

## 🌐 Custom Domain

1. Go to Project Settings → Domains
2. Add your custom domain
3. Configure DNS records as instructed
4. Update `FRONTEND_URL` environment variable
5. Redeploy

---

## 📈 Scaling Considerations

### Vercel Limits (Free Tier)

- 100 GB bandwidth/month
- 100 hours serverless function execution/month
- 6,000 builds/month
- 12 serverless functions per deployment

### Upgrade Options

For production use, consider:
- **Pro Plan** ($20/month): Higher limits, better performance
- **Enterprise**: Custom limits, SLA, dedicated support

### Database Scaling

- Neon Free Tier: 0.5 GB storage, 1 compute unit
- Upgrade Neon for production workloads
- Consider connection pooling for high traffic

---

## 🆘 Support Resources

- [Vercel Documentation](https://vercel.com/docs)
- [Neon Documentation](https://neon.tech/docs)
- [Create React App Deployment](https://create-react-app.dev/docs/deployment/)

---

## ✅ Deployment Checklist

Before deploying to production:

- [ ] All environment variables configured
- [ ] Database migrations run
- [ ] Admin user created
- [ ] Security settings reviewed
- [ ] CORS properly configured
- [ ] Rate limiting enabled
- [ ] Error handling tested
- [ ] Frontend build successful
- [ ] API endpoints tested
- [ ] Authentication working
- [ ] Custom domain configured (if applicable)
- [ ] SSL/HTTPS enabled
- [ ] Monitoring set up
- [ ] Backup strategy in place

---

## 🎉 Success!

Your Sanctuary Banking app should now be live on Vercel!

**Test your deployment:**
1. Visit your Vercel URL
2. Try logging in
3. Test key features (accounts, transfers, etc.)
4. Check API responses in browser DevTools
5. Monitor function logs for errors

**Next Steps:**
- Set up monitoring and alerts
- Configure automated backups
- Plan for scaling
- Document your deployment process
- Train your team on the platform

---

*Last Updated: March 2026*
