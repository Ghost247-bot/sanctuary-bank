const express = require('express');
const { authenticate } = require('../middleware/auth');
const { requireAdmin } = require('../middleware/role-auth');

const router = express.Router();

// ── GET /api/admin/stats ─────────────────────────────────────────────────────
router.get('/stats', authenticate, requireAdmin, async (req, res) => {
  try {
    const [
      usersRes,
      accountsRes,
      transactionsRes,
      loansRes,
      sessionsRes,
      todayTxRes,
      volumeRes,
      newUsersRes
    ] = await Promise.all([
      query('SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE is_active = true) AS active FROM users').catch(() => ({ rows: [{ total: 0, active: 0 }] })),
      query('SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status = \'active\') AS active FROM accounts').catch(() => ({ rows: [{ total: 0, active: 0 }] })),
      query(`SELECT COUNT(*) AS total,
               COUNT(*) FILTER (WHERE status = 'completed') AS completed,
               COUNT(*) FILTER (WHERE status = 'pending') AS pending,
               COUNT(*) FILTER (WHERE status = 'failed') AS failed
             FROM transactions`).catch(() => ({ rows: [{ total: 0, completed: 0, pending: 0, failed: 0 }] })),
      query(`SELECT COUNT(*) AS total,
               COUNT(*) FILTER (WHERE status = 'pending') AS pending,
               COUNT(*) FILTER (WHERE status = 'active') AS active,
               COUNT(*) FILTER (WHERE status = 'defaulted') AS defaulted
             FROM loans`).catch(() => ({ rows: [{ total: 0, pending: 0, active: 0, defaulted: 0 }] })),
      query(`SELECT COUNT(*) AS total FROM user_sessions WHERE expires_at > NOW()`).catch(() => ({ rows: [{ total: 0 }] })),
      query(`SELECT COUNT(*) AS total FROM transactions WHERE created_at >= CURRENT_DATE`).catch(() => ({ rows: [{ total: 0 }] })),
      query(`SELECT COALESCE(SUM(amount),0) AS total_volume,
               COALESCE(SUM(amount) FILTER (WHERE created_at >= CURRENT_DATE),0) AS today_volume
             FROM transactions WHERE status = 'completed'`).catch(() => ({ rows: [{ total_volume: 0, today_volume: 0 }] })),
      query(`SELECT COUNT(*) AS total FROM users WHERE created_at >= CURRENT_DATE`).catch(() => ({ rows: [{ total: 0 }] }))
    ]);

    res.json({
      success: true,
      data: {
        users: {
          total: parseInt(usersRes.rows[0].total),
          active: parseInt(usersRes.rows[0].active)
        },
        accounts: {
          total: parseInt(accountsRes.rows[0].total),
          active: parseInt(accountsRes.rows[0].active)
        },
        transactions: {
          total: parseInt(transactionsRes.rows[0].total),
          completed: parseInt(transactionsRes.rows[0].completed),
          pending: parseInt(transactionsRes.rows[0].pending),
          failed: parseInt(transactionsRes.rows[0].failed),
          today: parseInt(todayTxRes.rows[0].total)
        },
        loans: {
          total: parseInt(loansRes.rows[0].total),
          pending: parseInt(loansRes.rows[0].pending),
          active: parseInt(loansRes.rows[0].active),
          defaulted: parseInt(loansRes.rows[0].defaulted)
        },
        sessions: {
          active: parseInt(sessionsRes.rows[0].total)
        },
        volume: {
          total: parseFloat(volumeRes.rows[0].total_volume),
          today: parseFloat(volumeRes.rows[0].today_volume)
        },
        newUsersToday: parseInt(newUsersRes.rows[0].total)
      }
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch stats' });
  }
});

// ── GET /api/admin/dashboard-extended ───────────────────────────────────────
router.get('/dashboard-extended', authenticate, requireAdmin, async (req, res) => {
  try {
    const [
      recentTxRes,
      recentUsersRes,
      recentAuditRes,
      pendingLoansRes,
      topAccountsRes,
      volumeChartRes,
      kycPendingRes,
      failedTxRes,
      roleDistRes,
      kycDistRes,
      acctTypeRes,
      revenueByTypeRes,
      flaggedTxRes,
      newUsersTrendRes
    ] = await Promise.all([
      // Last 8 transactions
      query(`
        SELECT t.id, t.amount, t.type, t.status, t.created_at, t.description,
               fa.account_number AS from_acct,
               fu.first_name AS from_first, fu.last_name AS from_last,
               ta.account_number AS to_acct,
               tu.first_name AS to_first, tu.last_name AS to_last
        FROM transactions t
        LEFT JOIN accounts fa ON fa.id = t.from_account_id
        LEFT JOIN users fu ON fu.id = fa.user_id
        LEFT JOIN accounts ta ON ta.id = t.to_account_id
        LEFT JOIN users tu ON tu.id = ta.user_id
        ORDER BY t.created_at DESC LIMIT 8
      `).catch(() => ({ rows: [] })),
      // Last 6 registered users
      query(`
        SELECT u.id, u.first_name, u.last_name, u.email, u.is_active, u.kyc_status,
               u.created_at, COALESCE(ur.name,'customer') AS role
        FROM users u
        LEFT JOIN user_roles ur ON ur.id = u.role_id
        ORDER BY u.created_at DESC LIMIT 6
      `).catch(() => ({ rows: [] })),
      // Last 8 audit log entries
      query(`
        SELECT al.id, al.action, al.resource_type, al.ip_address, al.created_at,
               u.first_name, u.last_name, u.email
        FROM audit_logs al
        LEFT JOIN users u ON u.id = al.user_id
        ORDER BY al.created_at DESC LIMIT 8
      `).catch(() => ({ rows: [] })),
      // Pending loan approvals
      query(`
        SELECT l.id, l.loan_type, l.amount, l.application_date, l.purpose,
               u.first_name, u.last_name, u.email
        FROM loans l
        JOIN users u ON u.id = l.user_id
        WHERE l.status = 'pending'
        ORDER BY l.application_date ASC LIMIT 5
      `).catch(() => ({ rows: [] })),
      // Top 5 accounts by balance
      query(`
        SELECT a.id, a.account_number, a.balance, a.status,
               at.name AS account_type,
               u.first_name, u.last_name, u.email
        FROM accounts a
        JOIN account_types at ON at.id = a.account_type_id
        JOIN users u ON u.id = a.user_id
        WHERE a.status = 'active'
        ORDER BY a.balance DESC LIMIT 5
      `).catch(() => ({ rows: [] })),
      // Daily transaction volume for past 7 days
      query(`
        SELECT DATE(created_at) AS day,
               COUNT(*) AS count,
               COALESCE(SUM(amount),0) AS volume
        FROM transactions
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY DATE(created_at)
        ORDER BY day ASC
      `).catch(() => ({ rows: [] })),
      // KYC pending count
      query(`SELECT COUNT(*) AS total FROM users WHERE kyc_status = 'pending'`).catch(() => ({ rows: [{ total: 0 }] })),
      // Failed transactions last 24h
      query(`
        SELECT COUNT(*) AS total, COALESCE(SUM(amount),0) AS volume
        FROM transactions
        WHERE status = 'failed' AND created_at >= NOW() - INTERVAL '24 hours'
      `).catch(() => ({ rows: [{ total: 0, volume: 0 }] })),
      // User role distribution
      query(`
        SELECT COALESCE(ur.name,'customer') AS role, COUNT(*) AS total
        FROM users u
        LEFT JOIN user_roles ur ON ur.id = u.role_id
        GROUP BY COALESCE(ur.name,'customer')
        ORDER BY total DESC
      `).catch(() => ({ rows: [] })),
      // KYC status distribution
      query(`
        SELECT COALESCE(kyc_status,'pending') AS status, COUNT(*) AS total
        FROM users
        GROUP BY COALESCE(kyc_status,'pending')
        ORDER BY total DESC
      `).catch(() => ({ rows: [] })),
      // Account type balance breakdown
      query(`
        SELECT at.name AS account_type, at.code,
               COUNT(a.id) AS account_count,
               COALESCE(SUM(a.balance),0) AS total_balance,
               COALESCE(AVG(a.balance),0) AS avg_balance
        FROM accounts a
        JOIN account_types at ON at.id = a.account_type_id
        WHERE a.status = 'active'
        GROUP BY at.name, at.code
        ORDER BY total_balance DESC
      `).catch(() => ({ rows: [] })),
      // 30-day revenue by transaction type (completed only)
      query(`
        SELECT type,
               COUNT(*) AS count,
               COALESCE(SUM(amount),0) AS volume,
               DATE(created_at) AS day
        FROM transactions
        WHERE status = 'completed' AND created_at >= NOW() - INTERVAL '30 days'
        GROUP BY type, DATE(created_at)
        ORDER BY day ASC
      `).catch(() => ({ rows: [] })),
      // Flagged activity: large txns (>$10k) + repeated failures in last 48h
      query(`
        (
          SELECT t.id, t.amount, t.type, t.status, t.created_at,
                 u.first_name, u.last_name, u.email,
                 'large_transaction' AS flag_reason
          FROM transactions t
          LEFT JOIN accounts a ON a.id = COALESCE(t.from_account_id, t.to_account_id)
          LEFT JOIN users u ON u.id = a.user_id
          WHERE t.amount >= 10000 AND t.created_at >= NOW() - INTERVAL '48 hours'
          ORDER BY t.amount DESC LIMIT 5
        )
        UNION ALL
        (
          SELECT t.id, t.amount, t.type, t.status, t.created_at,
                 u.first_name, u.last_name, u.email,
                 'repeated_failure' AS flag_reason
          FROM transactions t
          LEFT JOIN accounts a ON a.id = COALESCE(t.from_account_id, t.to_account_id)
          LEFT JOIN users u ON u.id = a.user_id
          WHERE t.status = 'failed' AND t.created_at >= NOW() - INTERVAL '48 hours'
          ORDER BY t.created_at DESC LIMIT 5
        )
        ORDER BY created_at DESC LIMIT 8
      `).catch(() => ({ rows: [] })),
      // New users trend last 14 days
      query(`
        SELECT DATE(created_at) AS day, COUNT(*) AS count
        FROM users
        WHERE created_at >= NOW() - INTERVAL '14 days'
        GROUP BY DATE(created_at)
        ORDER BY day ASC
      `).catch(() => ({ rows: [] }))
    ]);

    res.json({
      success: true,
      data: {
        recentTransactions: recentTxRes.rows.map(t => ({
          id: t.id,
          amount: parseFloat(t.amount),
          type: t.type,
          status: t.status,
          description: t.description,
          createdAt: t.created_at,
          from: t.from_acct ? { accountNumber: t.from_acct, name: `${t.from_first} ${t.from_last}` } : null,
          to: t.to_acct ? { accountNumber: t.to_acct, name: `${t.to_first} ${t.to_last}` } : null
        })),
        recentUsers: recentUsersRes.rows.map(u => ({
          id: u.id,
          firstName: u.first_name,
          lastName: u.last_name,
          email: u.email,
          isActive: u.is_active,
          kycStatus: u.kyc_status,
          role: u.role,
          createdAt: u.created_at
        })),
        recentAudit: recentAuditRes.rows.map(l => ({
          id: l.id,
          action: l.action,
          resourceType: l.resource_type,
          ipAddress: l.ip_address,
          createdAt: l.created_at,
          user: l.email ? { name: `${l.first_name} ${l.last_name}`, email: l.email } : null
        })),
        pendingLoans: pendingLoansRes.rows.map(l => ({
          id: l.id,
          loanType: l.loan_type,
          amount: parseFloat(l.amount),
          purpose: l.purpose,
          applicationDate: l.application_date,
          applicant: { name: `${l.first_name} ${l.last_name}`, email: l.email }
        })),
        topAccounts: topAccountsRes.rows.map(a => ({
          id: a.id,
          accountNumber: a.account_number,
          balance: parseFloat(a.balance),
          accountType: a.account_type,
          status: a.status,
          owner: { name: `${a.first_name} ${a.last_name}`, email: a.email }
        })),
        volumeChart: volumeChartRes.rows.map(r => ({
          day: r.day,
          count: parseInt(r.count),
          volume: parseFloat(r.volume)
        })),
        kycPending: parseInt(kycPendingRes.rows[0].total),
        failedLast24h: {
          count: parseInt(failedTxRes.rows[0].total),
          volume: parseFloat(failedTxRes.rows[0].volume)
        },
        roleDist: roleDistRes.rows.map(r => ({
          role: r.role,
          total: parseInt(r.total)
        })),
        kycDist: kycDistRes.rows.map(r => ({
          status: r.status,
          total: parseInt(r.total)
        })),
        accountTypeDist: acctTypeRes.rows.map(r => ({
          accountType: r.account_type,
          code: r.code,
          accountCount: parseInt(r.account_count),
          totalBalance: parseFloat(r.total_balance),
          avgBalance: parseFloat(r.avg_balance)
        })),
        revenueByType: revenueByTypeRes.rows.map(r => ({
          type: r.type,
          count: parseInt(r.count),
          volume: parseFloat(r.volume),
          day: r.day
        })),
        flaggedActivity: flaggedTxRes.rows.map(r => ({
          id: r.id,
          amount: parseFloat(r.amount),
          type: r.type,
          status: r.status,
          createdAt: r.created_at,
          flagReason: r.flag_reason,
          user: r.email ? { name: `${r.first_name} ${r.last_name}`, email: r.email } : null
        })),
        newUsersTrend: newUsersTrendRes.rows.map(r => ({
          day: r.day,
          count: parseInt(r.count)
        }))
      }
    });
  } catch (err) {
    console.error('Dashboard extended error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch extended dashboard data' });
  }
});

// ── GET /api/admin/users ─────────────────────────────────────────────────────
router.get('/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const { search = '', role = '', status = '', page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = [];
    let params = [];
    let idx = 1;

    if (search) {
      conditions.push(`(u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (role) {
      conditions.push(`ur.name = $${idx}`);
      params.push(role);
      idx++;
    }
    if (status === 'active') {
      conditions.push(`u.is_active = true`);
    } else if (status === 'inactive') {
      conditions.push(`u.is_active = false`);
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const countRes = await query(`SELECT COUNT(*) AS total FROM users u LEFT JOIN user_roles ur ON ur.id = u.role_id ${where}`, params)
      .catch(() => ({ rows: [{ total: 0 }] }));

    params.push(parseInt(limit), offset);
    const usersRes = await query(`
      SELECT
        u.id, u.email, u.first_name, u.last_name, u.phone,
        COALESCE(ur.name, 'customer') AS role,
        u.is_active, u.is_verified, u.kyc_status,
        u.created_at, u.last_login AS last_login_at,
        COUNT(a.id) AS account_count,
        COALESCE(SUM(a.balance),0) AS total_balance
      FROM users u
      LEFT JOIN user_roles ur ON ur.id = u.role_id
      LEFT JOIN accounts a ON a.user_id = u.id
      ${where}
      GROUP BY u.id, ur.name
      ORDER BY u.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, params).catch(() => ({ rows: [] }));

    res.json({
      success: true,
      data: {
        users: usersRes.rows.map(u => ({
          id: u.id,
          email: u.email,
          firstName: u.first_name,
          lastName: u.last_name,
          phone: u.phone,
          role: u.role,
          isActive: u.is_active,
          isVerified: u.is_verified,
          kycStatus: u.kyc_status,
          createdAt: u.created_at,
          lastLoginAt: u.last_login_at,
          accountCount: parseInt(u.account_count),
          totalBalance: parseFloat(u.total_balance)
        })),
        pagination: {
          total: parseInt(countRes.rows[0].total),
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(parseInt(countRes.rows[0].total) / parseInt(limit))
        }
      }
    });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
});

// ── PATCH /api/admin/users/:id/status ───────────────────────────────────────
router.patch('/users/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const result = await query(
      'UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, email, is_active',
      [isActive, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1, 'USER_STATUS_CHANGED', 'user', $2, $3, $4)`,
      [req.user.id, id, JSON.stringify({ isActive }), req.ip]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update user status error:', err);
    res.status(500).json({ success: false, message: 'Failed to update user status' });
  }
});

// ── PATCH /api/admin/users/:id/role ─────────────────────────────────────────
router.patch('/users/:id/role', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const allowedRoles = ['customer', 'employee', 'manager', 'admin'];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    const roleRes = await query('SELECT id FROM user_roles WHERE name = $1', [role]);
    if (!roleRes.rows.length) {
      return res.status(400).json({ success: false, message: 'Role not found' });
    }

    const result = await query(
      'UPDATE users SET role_id = $1, updated_at = NOW() WHERE id = $2 RETURNING id, email',
      [roleRes.rows[0].id, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1, 'USER_ROLE_CHANGED', 'user', $2, $3, $4)`,
      [req.user.id, id, JSON.stringify({ role }), req.ip]
    );

    res.json({ success: true, data: { ...result.rows[0], role } });
  } catch (err) {
    console.error('Update user role error:', err);
    res.status(500).json({ success: false, message: 'Failed to update user role' });
  }
});

// ── POST /api/admin/users ────────────────────────────────────────────────────
router.post('/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const { firstName, lastName, email, phone, password, role = 'customer', kycStatus = 'pending', isActive = true } = req.body;

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ success: false, message: 'firstName, lastName, email and password are required' });
    }

    const exists = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (exists.rows.length) {
      return res.status(409).json({ success: false, message: 'Email already in use' });
    }

    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash(password, 12);

    const roleRes = await query('SELECT id FROM user_roles WHERE name = $1', [role]);
    if (!roleRes.rows.length) {
      return res.status(400).json({ success: false, message: 'Invalid role' });
    }

    const result = await query(
      `INSERT INTO users (first_name, last_name, email, phone, password_hash, role_id, kyc_status, is_active, is_verified, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,false,NOW(),NOW()) RETURNING id, first_name, last_name, email`,
      [firstName.trim(), lastName.trim(), email.toLowerCase().trim(), phone || null, passwordHash, roleRes.rows[0].id, kycStatus, isActive]
    );

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'USER_CREATED','user',$2,$3,$4)`,
      [req.user.id, result.rows[0].id, JSON.stringify({ email, role }), req.ip]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ success: false, message: 'Failed to create user' });
  }
});

// ── PUT /api/admin/users/:id ─────────────────────────────────────────────────
router.put('/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, email, phone, kycStatus, isActive, role } = req.body;

    const fields = [];
    const vals = [];
    let idx = 1;

    if (firstName !== undefined) { fields.push(`first_name = $${idx++}`); vals.push(firstName.trim()); }
    if (lastName  !== undefined) { fields.push(`last_name = $${idx++}`);  vals.push(lastName.trim()); }
    if (email     !== undefined) { fields.push(`email = $${idx++}`);      vals.push(email.toLowerCase().trim()); }
    if (phone     !== undefined) { fields.push(`phone = $${idx++}`);      vals.push(phone || null); }
    if (kycStatus !== undefined) { fields.push(`kyc_status = $${idx++}`); vals.push(kycStatus); }
    if (isActive  !== undefined) { fields.push(`is_active = $${idx++}`);  vals.push(isActive); }

    if (role !== undefined) {
      const roleRes = await query('SELECT id FROM user_roles WHERE name = $1', [role]);
      if (!roleRes.rows.length) return res.status(400).json({ success: false, message: 'Invalid role' });
      fields.push(`role_id = $${idx++}`);
      vals.push(roleRes.rows[0].id);
    }

    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update' });

    fields.push(`updated_at = NOW()`);
    vals.push(id);

    const result = await query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING id, first_name, last_name, email`,
      vals
    );

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'User not found' });

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'USER_UPDATED','user',$2,$3,$4)`,
      [req.user.id, id, JSON.stringify(req.body), req.ip]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ success: false, message: 'Failed to update user' });
  }
});

// ── DELETE /api/admin/users/:id ──────────────────────────────────────────────
router.delete('/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    const userRes = await query('SELECT id, email, first_name, last_name FROM users WHERE id = $1', [id]);
    if (!userRes.rows.length) return res.status(404).json({ success: false, message: 'User not found' });

    await query('UPDATE user_sessions SET expires_at = NOW() WHERE user_id = $1', [id]);
    await query('DELETE FROM users WHERE id = $1', [id]);

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'USER_DELETED','user',$2,$3,$4)`,
      [req.user.id, id, JSON.stringify({ email: userRes.rows[0].email }), req.ip]
    );

    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete user' });
  }
});

// ── GET /api/admin/accounts ──────────────────────────────────────────────────
router.get('/accounts', authenticate, requireAdmin, async (req, res) => {
  try {
    const { search = '', status = '', page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = [];
    let params = [];
    let idx = 1;

    if (search) {
      conditions.push(`(a.account_number ILIKE $${idx} OR u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (status) {
      conditions.push(`a.status = $${idx}`);
      params.push(status);
      idx++;
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countRes = await query(`SELECT COUNT(*) AS total FROM accounts a JOIN users u ON u.id = a.user_id ${where}`, params);

    params.push(parseInt(limit), offset);
    const accountsRes = await query(`
      SELECT
        a.id, a.account_number, a.nickname, a.balance, a.available_balance,
        a.status, a.is_primary, a.created_at,
        at.name AS account_type, at.code AS account_type_code,
        u.id AS user_id, u.email, u.first_name, u.last_name,
        COUNT(t.id) AS transaction_count
      FROM accounts a
      JOIN account_types at ON at.id = a.account_type_id
      JOIN users u ON u.id = a.user_id
      LEFT JOIN transactions t ON t.from_account_id = a.id OR t.to_account_id = a.id
      ${where}
      GROUP BY a.id, at.id, u.id
      ORDER BY a.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, params);

    res.json({
      success: true,
      data: {
        accounts: accountsRes.rows.map(a => ({
          id: a.id,
          accountNumber: a.account_number,
          nickname: a.nickname,
          balance: parseFloat(a.balance),
          availableBalance: parseFloat(a.available_balance),
          status: a.status,
          isPrimary: a.is_primary,
          accountType: a.account_type,
          accountTypeCode: a.account_type_code,
          user: { id: a.user_id, email: a.email, firstName: a.first_name, lastName: a.last_name },
          transactionCount: parseInt(a.transaction_count),
          createdAt: a.created_at
        })),
        pagination: {
          total: parseInt(countRes.rows[0].total),
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(parseInt(countRes.rows[0].total) / parseInt(limit))
        }
      }
    });
  } catch (err) {
    console.error('Admin accounts error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch accounts' });
  }
});

// ── PATCH /api/admin/accounts/:id/status ────────────────────────────────────
router.patch('/accounts/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowed = ['active', 'frozen', 'closed'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const result = await query(
      'UPDATE accounts SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING id, account_number, status',
      [status, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1, 'ACCOUNT_STATUS_CHANGED', 'account', $2, $3, $4)`,
      [req.user.id, id, JSON.stringify({ status }), req.ip]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update account status error:', err);
    res.status(500).json({ success: false, message: 'Failed to update account status' });
  }
});

// ── POST /api/admin/accounts ─────────────────────────────────────────────────
router.post('/accounts', authenticate, requireAdmin, async (req, res) => {
  try {
    const { userId, accountTypeCode, nickname, initialBalance = 0, status = 'active', isPrimary = false } = req.body;

    if (!userId || !accountTypeCode) {
      return res.status(400).json({ success: false, message: 'userId and accountTypeCode are required' });
    }

    const userRes = await query('SELECT id FROM users WHERE id = $1', [userId]);
    if (!userRes.rows.length) return res.status(404).json({ success: false, message: 'User not found' });

    const typeRes = await query('SELECT id FROM account_types WHERE code = $1', [accountTypeCode]);
    if (!typeRes.rows.length) return res.status(400).json({ success: false, message: 'Invalid account type' });

    const acctNum = 'AC' + Date.now().toString().slice(-10);

    const result = await query(
      `INSERT INTO accounts (user_id, account_type_id, account_number, nickname, balance, available_balance, status, is_primary, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$5,$6,$7,NOW(),NOW()) RETURNING id, account_number`,
      [userId, typeRes.rows[0].id, acctNum, nickname || null, parseFloat(initialBalance), status, isPrimary]
    );

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'ACCOUNT_CREATED','account',$2,$3,$4)`,
      [req.user.id, result.rows[0].id, JSON.stringify({ userId, accountTypeCode, status }), req.ip]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Create account error:', err);
    res.status(500).json({ success: false, message: 'Failed to create account' });
  }
});

// ── PUT /api/admin/accounts/:id ──────────────────────────────────────────────
router.put('/accounts/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { nickname, balance, availableBalance, status, isPrimary } = req.body;

    const fields = [];
    const vals = [];
    let idx = 1;

    if (nickname          !== undefined) { fields.push(`nickname = $${idx++}`);           vals.push(nickname || null); }
    if (balance           !== undefined) { fields.push(`balance = $${idx++}`);            vals.push(parseFloat(balance)); }
    if (availableBalance  !== undefined) { fields.push(`available_balance = $${idx++}`);  vals.push(parseFloat(availableBalance)); }
    if (status            !== undefined) { fields.push(`status = $${idx++}`);             vals.push(status); }
    if (isPrimary         !== undefined) { fields.push(`is_primary = $${idx++}`);         vals.push(isPrimary); }

    if (!fields.length) return res.status(400).json({ success: false, message: 'No fields to update' });

    fields.push(`updated_at = NOW()`);
    vals.push(id);

    const result = await query(
      `UPDATE accounts SET ${fields.join(', ')} WHERE id = $${idx} RETURNING id, account_number, balance, status`,
      vals
    );

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Account not found' });

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'ACCOUNT_UPDATED','account',$2,$3,$4)`,
      [req.user.id, id, JSON.stringify(req.body), req.ip]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update account error:', err);
    res.status(500).json({ success: false, message: 'Failed to update account' });
  }
});

// ── DELETE /api/admin/accounts/:id ───────────────────────────────────────────
router.delete('/accounts/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const acctRes = await query('SELECT id, account_number, balance FROM accounts WHERE id = $1', [id]);
    if (!acctRes.rows.length) return res.status(404).json({ success: false, message: 'Account not found' });

    if (parseFloat(acctRes.rows[0].balance) !== 0) {
      return res.status(400).json({ success: false, message: 'Cannot delete account with non-zero balance. Zero out the balance first.' });
    }

    await query('DELETE FROM accounts WHERE id = $1', [id]);

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'ACCOUNT_DELETED','account',$2,$3,$4)`,
      [req.user.id, id, JSON.stringify({ accountNumber: acctRes.rows[0].account_number }), req.ip]
    );

    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (err) {
    console.error('Delete account error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete account' });
  }
});

// ── GET /api/admin/transactions ──────────────────────────────────────────────
router.get('/transactions', authenticate, requireAdmin, async (req, res) => {
  try {
    const { search = '', status = '', type = '', dateFrom = '', dateTo = '', page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = [];
    let params = [];
    let idx = 1;

    if (search) {
      conditions.push(`(t.reference_number ILIKE $${idx} OR fa_user.email ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (status) { conditions.push(`t.status = $${idx}`); params.push(status); idx++; }
    if (type)   { conditions.push(`t.type = $${idx}`);   params.push(type);   idx++; }
    if (dateFrom) { conditions.push(`t.created_at >= $${idx}`); params.push(dateFrom); idx++; }
    if (dateTo)   { conditions.push(`t.created_at <= $${idx}`); params.push(dateTo);   idx++; }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const countRes = await query(`
      SELECT COUNT(*) AS total FROM transactions t
      LEFT JOIN accounts fa ON fa.id = t.from_account_id
      LEFT JOIN users fa_user ON fa_user.id = fa.user_id
      ${where}
    `, params);

    params.push(parseInt(limit), offset);
    const txRes = await query(`
      SELECT
        t.id, t.reference_number, t.amount, t.currency, t.type,
        t.description, t.category, t.status, t.created_at, t.completed_at,
        fa.account_number AS from_account_number,
        fa_user.id AS from_user_id, fa_user.email AS from_email,
        fa_user.first_name AS from_first_name, fa_user.last_name AS from_last_name,
        ta.account_number AS to_account_number,
        ta_user.email AS to_email,
        ta_user.first_name AS to_first_name, ta_user.last_name AS to_last_name
      FROM transactions t
      LEFT JOIN accounts fa ON fa.id = t.from_account_id
      LEFT JOIN users fa_user ON fa_user.id = fa.user_id
      LEFT JOIN accounts ta ON ta.id = t.to_account_id
      LEFT JOIN users ta_user ON ta_user.id = ta.user_id
      ${where}
      ORDER BY t.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, params);

    res.json({
      success: true,
      data: {
        transactions: txRes.rows.map(t => ({
          id: t.id,
          referenceNumber: t.reference_number,
          amount: parseFloat(t.amount),
          currency: t.currency,
          type: t.type,
          description: t.description,
          category: t.category,
          status: t.status,
          createdAt: t.created_at,
          completedAt: t.completed_at,
          fromAccount: t.from_account_number ? {
            accountNumber: t.from_account_number,
            user: { id: t.from_user_id, email: t.from_email, firstName: t.from_first_name, lastName: t.from_last_name }
          } : null,
          toAccount: t.to_account_number ? {
            accountNumber: t.to_account_number,
            user: { email: t.to_email, firstName: t.to_first_name, lastName: t.to_last_name }
          } : null
        })),
        pagination: {
          total: parseInt(countRes.rows[0].total),
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(parseInt(countRes.rows[0].total) / parseInt(limit))
        }
      }
    });
  } catch (err) {
    console.error('Admin transactions error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch transactions' });
  }
});

// ── GET /api/admin/loans ─────────────────────────────────────────────────────
router.get('/loans', authenticate, requireAdmin, async (req, res) => {
  try {
    const { search = '', status = '', type = '', page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = [];
    let params = [];
    let idx = 1;

    if (search) {
      conditions.push(`(u.email ILIKE $${idx} OR u.first_name ILIKE $${idx} OR u.last_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (status) { conditions.push(`l.status = $${idx}`); params.push(status); idx++; }
    if (type)   { conditions.push(`l.loan_type = $${idx}`); params.push(type); idx++; }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countRes = await query(`SELECT COUNT(*) AS total FROM loans l JOIN users u ON u.id = l.user_id ${where}`, params);

    params.push(parseInt(limit), offset);
    const loansRes = await query(`
      SELECT
        l.id, l.loan_type, l.amount, l.interest_rate, l.term_months,
        l.monthly_payment, l.balance, l.status, l.purpose,
        l.application_date, l.approved_date, l.maturity_date,
        u.id AS user_id, u.email, u.first_name, u.last_name
      FROM loans l
      JOIN users u ON u.id = l.user_id
      ${where}
      ORDER BY l.application_date DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, params);

    res.json({
      success: true,
      data: {
        loans: loansRes.rows.map(l => ({
          id: l.id,
          loanType: l.loan_type,
          amount: parseFloat(l.amount),
          interestRate: parseFloat(l.interest_rate),
          termMonths: l.term_months,
          monthlyPayment: parseFloat(l.monthly_payment),
          balance: parseFloat(l.balance),
          status: l.status,
          purpose: l.purpose,
          applicationDate: l.application_date,
          approvedDate: l.approved_date,
          maturityDate: l.maturity_date,
          user: { id: l.user_id, email: l.email, firstName: l.first_name, lastName: l.last_name }
        })),
        pagination: {
          total: parseInt(countRes.rows[0].total),
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(parseInt(countRes.rows[0].total) / parseInt(limit))
        }
      }
    });
  } catch (err) {
    console.error('Admin loans error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch loans' });
  }
});

// ── PATCH /api/admin/loans/:id/status ───────────────────────────────────────
router.patch('/loans/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const allowed = ['pending', 'approved', 'active', 'paid_off', 'defaulted', 'rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const extra = status === 'approved' ? ', approved_date = NOW()' : '';
    const result = await query(
      `UPDATE loans SET status = $1${extra}, updated_at = NOW() WHERE id = $2 RETURNING id, status`,
      [status, id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Loan not found' });
    }

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1, 'LOAN_STATUS_CHANGED', 'loan', $2, $3, $4)`,
      [req.user.id, id, JSON.stringify({ status }), req.ip]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Update loan status error:', err);
    res.status(500).json({ success: false, message: 'Failed to update loan status' });
  }
});

// ── GET /api/admin/audit ─────────────────────────────────────────────────────
router.get('/audit', authenticate, requireAdmin, async (req, res) => {
  try {
    const { action = '', dateFrom = '', dateTo = '', page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let conditions = [];
    let params = [];
    let idx = 1;

    if (action) { conditions.push(`al.action = $${idx}`); params.push(action); idx++; }
    if (dateFrom) { conditions.push(`al.created_at >= $${idx}`); params.push(dateFrom); idx++; }
    if (dateTo)   { conditions.push(`al.created_at <= $${idx}`); params.push(dateTo);   idx++; }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const countRes = await query(`SELECT COUNT(*) AS total FROM audit_logs al ${where}`, params);

    params.push(parseInt(limit), offset);
    const logsRes = await query(`
      SELECT
        al.id, al.action, al.resource_type, al.resource_id,
        al.old_values, al.new_values, al.ip_address, al.created_at,
        u.id AS user_id, u.email, u.first_name, u.last_name,
        COALESCE(ur.name, 'customer') AS role
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      LEFT JOIN user_roles ur ON ur.id = u.role_id
      ${where}
      ORDER BY al.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `, params);

    res.json({
      success: true,
      data: {
        logs: logsRes.rows.map(l => ({
          id: l.id,
          action: l.action,
          resourceType: l.resource_type,
          resourceId: l.resource_id,
          oldValues: l.old_values,
          newValues: l.new_values,
          ipAddress: l.ip_address,
          createdAt: l.created_at,
          user: l.user_id ? { id: l.user_id, email: l.email, firstName: l.first_name, lastName: l.last_name, role: l.role } : null
        })),
        pagination: {
          total: parseInt(countRes.rows[0].total),
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(parseInt(countRes.rows[0].total) / parseInt(limit))
        }
      }
    });
  } catch (err) {
    console.error('Admin audit error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
});

// ── GET /api/admin/sessions ──────────────────────────────────────────────────
router.get('/sessions', authenticate, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countRes = await query('SELECT COUNT(*) AS total FROM user_sessions WHERE expires_at > NOW()');
    const sessRes = await query(`
      SELECT
        s.id, s.ip_address, s.user_agent,
        s.expires_at, s.created_at, s.last_active,
        u.id AS user_id, u.email, u.first_name, u.last_name,
        COALESCE(ur.name, 'customer') AS role
      FROM user_sessions s
      JOIN users u ON u.id = s.user_id
      LEFT JOIN user_roles ur ON ur.id = u.role_id
      WHERE s.expires_at > NOW()
      ORDER BY s.last_active DESC
      LIMIT $1 OFFSET $2
    `, [parseInt(limit), offset]);

    res.json({
      success: true,
      data: {
        sessions: sessRes.rows.map(s => ({
          id: s.id,
          ipAddress: s.ip_address,
          userAgent: s.user_agent,
          isActive: true,
          expiresAt: s.expires_at,
          createdAt: s.created_at,
          lastAccessedAt: s.last_active,
          user: { id: s.user_id, email: s.email, firstName: s.first_name, lastName: s.last_name, role: s.role }
        })),
        pagination: {
          total: parseInt(countRes.rows[0].total),
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(parseInt(countRes.rows[0].total) / parseInt(limit))
        }
      }
    });
  } catch (err) {
    console.error('Admin sessions error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch sessions' });
  }
});

// ── DELETE /api/admin/sessions/:id ──────────────────────────────────────────
router.delete('/sessions/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await query('UPDATE user_sessions SET expires_at = NOW() WHERE id = $1', [req.params.id]);
    res.json({ success: true, message: 'Session terminated' });
  } catch (err) {
    console.error('Terminate session error:', err);
    res.status(500).json({ success: false, message: 'Failed to terminate session' });
  }
});

// ── DB EXPLORER ──────────────────────────────────────────────────────────────
// Whitelist of tables admins are allowed to browse/edit (excludes nothing but
// enforces that callers cannot query arbitrary system catalogs).
const DB_ALLOWED_TABLES = [
  'users', 'accounts', 'account_types', 'transactions', 'loans',
  'user_roles', 'user_sessions', 'audit_logs', 'notifications',
  'interest_rates', 'cards', 'bills', 'investments',
];

// GET /api/admin/db/tables  – list all browsable tables with row counts
router.get('/db/tables', authenticate, requireAdmin, async (req, res) => {
  try {
    const result = await query(`
      SELECT
        t.table_name,
        (SELECT reltuples::bigint FROM pg_class WHERE relname = t.table_name) AS approx_rows
      FROM information_schema.tables t
      WHERE t.table_schema = 'public'
        AND t.table_type = 'BASE TABLE'
      ORDER BY t.table_name
    `);
    const tables = result.rows
      .filter(r => DB_ALLOWED_TABLES.includes(r.table_name))
      .map(r => ({ name: r.table_name, approxRows: parseInt(r.approx_rows) || 0 }));
    res.json({ success: true, data: { tables } });
  } catch (err) {
    console.error('DB list tables error:', err);
    res.status(500).json({ success: false, message: 'Failed to list tables' });
  }
});

// GET /api/admin/db/tables/:table  – paginated rows + column schema
router.get('/db/tables/:table', authenticate, requireAdmin, async (req, res) => {
  try {
    const { table } = req.params;
    if (!DB_ALLOWED_TABLES.includes(table)) {
      return res.status(403).json({ success: false, message: 'Table not accessible' });
    }

    const { page = 1, limit = 50, search = '', searchCol = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    // Column schema
    const schemaRes = await query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
      ORDER BY ordinal_position
    `, [table]);

    const columns = schemaRes.rows;

    // Build rows query with optional search
    let rowsQuery, countQuery, params;
    if (search && searchCol && columns.find(c => c.column_name === searchCol)) {
      const safeCol = searchCol.replace(/[^a-z0-9_]/gi, '');
      rowsQuery  = `SELECT * FROM "${table}" WHERE "${safeCol}"::text ILIKE $1 ORDER BY 1 LIMIT $2 OFFSET $3`;
      countQuery = `SELECT COUNT(*) FROM "${table}" WHERE "${safeCol}"::text ILIKE $1`;
      params = [`%${search}%`];
    } else {
      rowsQuery  = `SELECT * FROM "${table}" ORDER BY 1 LIMIT $1 OFFSET $2`;
      countQuery = `SELECT COUNT(*) FROM "${table}"`;
      params = [];
    }

    const [rowsRes, countRes] = await Promise.all([
      query(rowsQuery,  [...params, parseInt(limit), offset]),
      query(countQuery, params),
    ]);

    const total = parseInt(countRes.rows[0].count);
    res.json({
      success: true,
      data: {
        columns,
        rows: rowsRes.rows,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit)),
        },
      },
    });
  } catch (err) {
    console.error('DB browse table error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch table data' });
  }
});

// PUT /api/admin/db/tables/:table/:id  – update a single row by primary key id
router.put('/db/tables/:table/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { table, id } = req.params;
    if (!DB_ALLOWED_TABLES.includes(table)) {
      return res.status(403).json({ success: false, message: 'Table not accessible' });
    }

    const updates = req.body; // { col: value, ... }
    if (!updates || !Object.keys(updates).length) {
      return res.status(400).json({ success: false, message: 'No fields provided' });
    }

    // Validate column names against schema
    const schemaRes = await query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`,
      [table]
    );
    const validCols = new Set(schemaRes.rows.map(r => r.column_name));

    const fields = [];
    const vals   = [];
    let idx = 1;
    for (const [col, val] of Object.entries(updates)) {
      if (!validCols.has(col) || col === 'id') continue; // skip unknown cols and id
      fields.push(`"${col}" = $${idx++}`);
      vals.push(val === '' ? null : val);
    }

    if (!fields.length) return res.status(400).json({ success: false, message: 'No valid fields to update' });

    vals.push(id);
    const result = await query(
      `UPDATE "${table}" SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      vals
    );

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Row not found' });

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'DB_ROW_UPDATED',$2,$3,$4,$5)`,
      [req.user.id, table, id, JSON.stringify(updates), req.ip]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('DB update row error:', err);
    res.status(500).json({ success: false, message: 'Failed to update row' });
  }
});

// DELETE /api/admin/db/tables/:table/:id  – delete a single row by primary key id
router.delete('/db/tables/:table/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { table, id } = req.params;
    if (!DB_ALLOWED_TABLES.includes(table)) {
      return res.status(403).json({ success: false, message: 'Table not accessible' });
    }

    // Prevent deleting own user record
    if (table === 'users' && id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
    }

    const existing = await query(`SELECT * FROM "${table}" WHERE id = $1`, [id]);
    if (!existing.rows.length) return res.status(404).json({ success: false, message: 'Row not found' });

    await query(`DELETE FROM "${table}" WHERE id = $1`, [id]);

    await query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, new_values, ip_address)
       VALUES ($1,'DB_ROW_DELETED',$2,$3,$4,$5)`,
      [req.user.id, table, id, JSON.stringify(existing.rows[0]), req.ip]
    );

    res.json({ success: true, message: 'Row deleted' });
  } catch (err) {
    console.error('DB delete row error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete row' });
  }
});

module.exports = router;
