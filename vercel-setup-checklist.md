# Vercel Deployment Quick Checklist

## Pre-Deployment

- [ ] Code pushed to Git repository (GitHub/GitLab/Bitbucket)
- [ ] Neon PostgreSQL database created and configured
- [ ] Database tables created (run migrations)
- [ ] Admin user created in database
- [ ] All secrets generated (JWT_SECRET, SESSION_SECRET)

## Vercel Setup

- [ ] Vercel account created
- [ ] Repository imported to Vercel
- [ ] Build settings verified:
  - Framework: Create React App
  - Build Command: `npm run vercel-build`
  - Output Directory: `build`
  - Install Command: `npm install`

## Environment Variables

Copy these to Vercel → Settings → Environment Variables:

### Required
- [ ] `NEON_DATABASE_URL` - Your Neon PostgreSQL connection string
- [ ] `JWT_SECRET` - Random 32+ character string
- [ ] `JWT_EXPIRES_IN` - `7d`
- [ ] `JWT_REFRESH_EXPIRES_IN` - `30d`
- [ ] `NODE_ENV` - `production`
- [ ] `PORT` - `5000`
- [ ] `FRONTEND_URL` - Your Vercel app URL (update after first deploy)

### Optional
- [ ] `SMTP_HOST` - Email server (if using email)
- [ ] `SMTP_PORT` - Email port
- [ ] `SMTP_USER` - Email username
- [ ] `SMTP_PASS` - Email password
- [ ] `EMAIL_FROM` - Sender email address
- [ ] `REDIS_URL` - Redis connection (if using caching)
- [ ] `RATE_LIMIT_WINDOW_MS` - `900000`
- [ ] `RATE_LIMIT_MAX_REQUESTS` - `100`
- [ ] `BCRYPT_ROUNDS` - `10`
- [ ] `SESSION_SECRET` - Random string

## First Deployment

- [ ] Click "Deploy" in Vercel
- [ ] Wait for build to complete
- [ ] Note your deployment URL
- [ ] Update `FRONTEND_URL` with actual URL
- [ ] Redeploy to apply CORS changes

## Post-Deployment Testing

- [ ] Visit your Vercel URL
- [ ] Test login with admin credentials
- [ ] Verify API endpoints work (`/api/health`)
- [ ] Test account creation (admin only)
- [ ] Test user dashboard features
- [ ] Check browser console for errors
- [ ] Review Vercel function logs

## Production Readiness

- [ ] Custom domain configured (optional)
- [ ] SSL/HTTPS verified
- [ ] Database backups configured
- [ ] Monitoring/alerts set up
- [ ] Error logging configured
- [ ] Rate limiting tested
- [ ] Security headers verified
- [ ] CORS properly restricted
- [ ] All default passwords changed
- [ ] Documentation updated

## Common Issues

**Build fails?**
- Check package.json dependencies
- Review build logs in Vercel
- Verify all files committed to Git

**API 404 errors?**
- Check vercel.json routes
- Verify api/index.js exists
- Check function logs

**Database connection fails?**
- Verify NEON_DATABASE_URL format
- Check SSL mode in connection string
- Ensure Neon allows Vercel connections

**CORS errors?**
- Update FRONTEND_URL to match deployment
- Redeploy after env var changes
- Check browser console for details

---

## Quick Commands

```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy from CLI
vercel --prod

# View logs
vercel logs

# List deployments
vercel ls
```

---

## Support

- Vercel Docs: https://vercel.com/docs
- Neon Docs: https://neon.tech/docs
- Project Issues: Check function logs in Vercel Dashboard
