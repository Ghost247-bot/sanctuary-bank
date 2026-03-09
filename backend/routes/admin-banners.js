const express = require('express');
const { query } = require('../config/database');
const { authenticate, requireAdmin } = require('../middleware/role-auth');

const router = express.Router();

router.use(authenticate);
router.use(requireAdmin);

// ── GET ALL BANNERS ─────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { status, target_type } = req.query;

    let queryText = `
      SELECT 
        b.id, b.title, b.subtitle, b.description, b.image_url, b.cta_text, 
        b.link_url, b.is_active, b.start_date, b.end_date, b.target_type, 
        b.sort_order, b.created_by, b.created_at, b.updated_at,
        u.first_name || ' ' || u.last_name as created_by_name
      FROM dashboard_banners b
      LEFT JOIN users u ON b.created_by = u.id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    if (status === 'active') {
      paramCount++;
      queryText += ` AND b.is_active = $${paramCount}`;
      params.push(true);
    } else if (status === 'inactive') {
      paramCount++;
      queryText += ` AND b.is_active = $${paramCount}`;
      params.push(false);
    }

    if (target_type) {
      paramCount++;
      queryText += ` AND b.target_type = $${paramCount}`;
      params.push(target_type);
    }

    queryText += ` ORDER BY b.sort_order ASC, b.created_at DESC`;

    const bannersResult = await query(queryText, params);

    const banners = await Promise.all(
      bannersResult.rows.map(async (banner) => {
        let targets = [];
        if (banner.target_type === 'specific_users' || banner.target_type === 'role_based') {
          const targetsResult = await query(`
            SELECT 
              bt.id, bt.user_id, bt.role,
              u.first_name || ' ' || u.last_name as user_name,
              u.email as user_email
            FROM dashboard_banner_targets bt
            LEFT JOIN users u ON bt.user_id = u.id
            WHERE bt.banner_id = $1
          `, [banner.id]);
          targets = targetsResult.rows;
        }

        return {
          id: banner.id,
          title: banner.title,
          subtitle: banner.subtitle,
          description: banner.description,
          imageUrl: banner.image_url,
          ctaText: banner.cta_text,
          linkUrl: banner.link_url,
          isActive: banner.is_active,
          startDate: banner.start_date,
          endDate: banner.end_date,
          targetType: banner.target_type,
          sortOrder: banner.sort_order,
          createdBy: banner.created_by,
          createdByName: banner.created_by_name,
          createdAt: banner.created_at,
          updatedAt: banner.updated_at,
          targets
        };
      })
    );

    res.json({
      success: true,
      data: {
        banners,
        total: banners.length
      }
    });

  } catch (error) {
    console.error('Get banners error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get banners'
    });
  }
});

// ── GET SINGLE BANNER ───────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const bannerResult = await query(`
      SELECT 
        b.id, b.title, b.subtitle, b.description, b.image_url, b.cta_text, 
        b.link_url, b.is_active, b.start_date, b.end_date, b.target_type, 
        b.sort_order, b.created_by, b.created_at, b.updated_at,
        u.first_name || ' ' || u.last_name as created_by_name
      FROM dashboard_banners b
      LEFT JOIN users u ON b.created_by = u.id
      WHERE b.id = $1
    `, [req.params.id]);

    if (bannerResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }

    const banner = bannerResult.rows[0];

    let targets = [];
    if (banner.target_type === 'specific_users' || banner.target_type === 'role_based') {
      const targetsResult = await query(`
        SELECT 
          bt.id, bt.user_id, bt.role,
          u.first_name || ' ' || u.last_name as user_name,
          u.email as user_email
        FROM dashboard_banner_targets bt
        LEFT JOIN users u ON bt.user_id = u.id
        WHERE bt.banner_id = $1
      `, [banner.id]);
      targets = targetsResult.rows;
    }

    res.json({
      success: true,
      data: {
        id: banner.id,
        title: banner.title,
        subtitle: banner.subtitle,
        description: banner.description,
        imageUrl: banner.image_url,
        ctaText: banner.cta_text,
        linkUrl: banner.link_url,
        isActive: banner.is_active,
        startDate: banner.start_date,
        endDate: banner.end_date,
        targetType: banner.target_type,
        sortOrder: banner.sort_order,
        createdBy: banner.created_by,
        createdByName: banner.created_by_name,
        createdAt: banner.created_at,
        updatedAt: banner.updated_at,
        targets
      }
    });

  } catch (error) {
    console.error('Get banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get banner'
    });
  }
});

// ── CREATE BANNER ───────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const {
      title,
      subtitle,
      description,
      imageUrl,
      ctaText,
      linkUrl,
      isActive = true,
      startDate,
      endDate,
      targetType = 'all_users',
      sortOrder = 0,
      targetUserIds = [],
      targetRoles = []
    } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: 'Title is required'
      });
    }

    if (!['all_users', 'specific_users', 'role_based'].includes(targetType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid target type. Must be: all_users, specific_users, or role_based'
      });
    }

    await query('BEGIN');

    try {
      const bannerResult = await query(`
        INSERT INTO dashboard_banners 
          (title, subtitle, description, image_url, cta_text, link_url, is_active, 
           start_date, end_date, target_type, sort_order, created_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING id, title, subtitle, description, image_url, cta_text, link_url, 
                  is_active, start_date, end_date, target_type, sort_order, 
                  created_by, created_at, updated_at
      `, [
        title,
        subtitle || null,
        description || null,
        imageUrl || null,
        ctaText || null,
        linkUrl || null,
        isActive,
        startDate || null,
        endDate || null,
        targetType,
        sortOrder,
        req.user.id
      ]);

      const banner = bannerResult.rows[0];

      if (targetType === 'specific_users' && targetUserIds.length > 0) {
        for (const userId of targetUserIds) {
          await query(`
            INSERT INTO dashboard_banner_targets (banner_id, user_id)
            VALUES ($1, $2)
            ON CONFLICT (banner_id, user_id) DO NOTHING
          `, [banner.id, userId]);
        }
      }

      if (targetType === 'role_based' && targetRoles.length > 0) {
        for (const role of targetRoles) {
          await query(`
            INSERT INTO dashboard_banner_targets (banner_id, role)
            VALUES ($1, $2)
            ON CONFLICT (banner_id, role) DO NOTHING
          `, [banner.id, role]);
        }
      }

      await query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Banner created successfully',
        data: {
          id: banner.id,
          title: banner.title,
          subtitle: banner.subtitle,
          description: banner.description,
          imageUrl: banner.image_url,
          ctaText: banner.cta_text,
          linkUrl: banner.link_url,
          isActive: banner.is_active,
          startDate: banner.start_date,
          endDate: banner.end_date,
          targetType: banner.target_type,
          sortOrder: banner.sort_order,
          createdBy: banner.created_by,
          createdAt: banner.created_at,
          updatedAt: banner.updated_at
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Create banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create banner'
    });
  }
});

// ── UPDATE BANNER ───────────────────────────────────────────────────────────
router.patch('/:id', async (req, res) => {
  try {
    const {
      title,
      subtitle,
      description,
      imageUrl,
      ctaText,
      linkUrl,
      isActive,
      startDate,
      endDate,
      targetType,
      sortOrder,
      targetUserIds,
      targetRoles
    } = req.body;

    const updates = [];
    const params = [];
    let paramCount = 0;

    if (title !== undefined) {
      paramCount++;
      updates.push(`title = $${paramCount}`);
      params.push(title);
    }

    if (subtitle !== undefined) {
      paramCount++;
      updates.push(`subtitle = $${paramCount}`);
      params.push(subtitle);
    }

    if (description !== undefined) {
      paramCount++;
      updates.push(`description = $${paramCount}`);
      params.push(description);
    }

    if (imageUrl !== undefined) {
      paramCount++;
      updates.push(`image_url = $${paramCount}`);
      params.push(imageUrl);
    }

    if (ctaText !== undefined) {
      paramCount++;
      updates.push(`cta_text = $${paramCount}`);
      params.push(ctaText);
    }

    if (linkUrl !== undefined) {
      paramCount++;
      updates.push(`link_url = $${paramCount}`);
      params.push(linkUrl);
    }

    if (isActive !== undefined) {
      paramCount++;
      updates.push(`is_active = $${paramCount}`);
      params.push(isActive);
    }

    if (startDate !== undefined) {
      paramCount++;
      updates.push(`start_date = $${paramCount}`);
      params.push(startDate);
    }

    if (endDate !== undefined) {
      paramCount++;
      updates.push(`end_date = $${paramCount}`);
      params.push(endDate);
    }

    if (targetType !== undefined) {
      if (!['all_users', 'specific_users', 'role_based'].includes(targetType)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid target type'
        });
      }
      paramCount++;
      updates.push(`target_type = $${paramCount}`);
      params.push(targetType);
    }

    if (sortOrder !== undefined) {
      paramCount++;
      updates.push(`sort_order = $${paramCount}`);
      params.push(sortOrder);
    }

    if (updates.length === 0 && !targetUserIds && !targetRoles) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    await query('BEGIN');

    try {
      if (updates.length > 0) {
        paramCount++;
        updates.push(`updated_at = NOW()`);
        params.push(req.params.id);

        const bannerResult = await query(`
          UPDATE dashboard_banners
          SET ${updates.join(', ')}
          WHERE id = $${paramCount}
          RETURNING id, title, subtitle, description, image_url, cta_text, link_url, 
                    is_active, start_date, end_date, target_type, sort_order, 
                    created_by, created_at, updated_at
        `, params);

        if (bannerResult.rows.length === 0) {
          await query('ROLLBACK');
          return res.status(404).json({
            success: false,
            message: 'Banner not found'
          });
        }
      }

      if (targetUserIds !== undefined) {
        await query('DELETE FROM dashboard_banner_targets WHERE banner_id = $1 AND user_id IS NOT NULL', [req.params.id]);
        
        if (targetUserIds.length > 0) {
          for (const userId of targetUserIds) {
            await query(`
              INSERT INTO dashboard_banner_targets (banner_id, user_id)
              VALUES ($1, $2)
              ON CONFLICT (banner_id, user_id) DO NOTHING
            `, [req.params.id, userId]);
          }
        }
      }

      if (targetRoles !== undefined) {
        await query('DELETE FROM dashboard_banner_targets WHERE banner_id = $1 AND role IS NOT NULL', [req.params.id]);
        
        if (targetRoles.length > 0) {
          for (const role of targetRoles) {
            await query(`
              INSERT INTO dashboard_banner_targets (banner_id, role)
              VALUES ($1, $2)
              ON CONFLICT (banner_id, role) DO NOTHING
            `, [req.params.id, role]);
          }
        }
      }

      const updatedBannerResult = await query(`
        SELECT 
          b.id, b.title, b.subtitle, b.description, b.image_url, b.cta_text, 
          b.link_url, b.is_active, b.start_date, b.end_date, b.target_type, 
          b.sort_order, b.created_by, b.created_at, b.updated_at
        FROM dashboard_banners b
        WHERE b.id = $1
      `, [req.params.id]);

      await query('COMMIT');

      const banner = updatedBannerResult.rows[0];

      res.json({
        success: true,
        message: 'Banner updated successfully',
        data: {
          id: banner.id,
          title: banner.title,
          subtitle: banner.subtitle,
          description: banner.description,
          imageUrl: banner.image_url,
          ctaText: banner.cta_text,
          linkUrl: banner.link_url,
          isActive: banner.is_active,
          startDate: banner.start_date,
          endDate: banner.end_date,
          targetType: banner.target_type,
          sortOrder: banner.sort_order,
          createdBy: banner.created_by,
          createdAt: banner.created_at,
          updatedAt: banner.updated_at
        }
      });

    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }

  } catch (error) {
    console.error('Update banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update banner'
    });
  }
});

// ── DELETE BANNER ───────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const result = await query(
      'DELETE FROM dashboard_banners WHERE id = $1 RETURNING id',
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }

    res.json({
      success: true,
      message: 'Banner deleted successfully'
    });

  } catch (error) {
    console.error('Delete banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete banner'
    });
  }
});

// ── UPDATE BANNER STATUS ────────────────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'isActive must be a boolean value'
      });
    }

    const result = await query(`
      UPDATE dashboard_banners
      SET is_active = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING id, title, is_active, updated_at
    `, [isActive, req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }

    const banner = result.rows[0];

    res.json({
      success: true,
      message: `Banner ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: {
        id: banner.id,
        title: banner.title,
        isActive: banner.is_active,
        updatedAt: banner.updated_at
      }
    });

  } catch (error) {
    console.error('Update banner status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update banner status'
    });
  }
});

// ── GET AVAILABLE USERS FOR TARGETING ───────────────────────────────────────
router.get('/targets/users', async (req, res) => {
  try {
    const usersResult = await query(`
      SELECT 
        u.id, u.email, u.first_name, u.last_name,
        COALESCE(ur.name, 'customer') as role
      FROM users u
      LEFT JOIN user_roles ur ON ur.id = u.role_id
      WHERE u.is_active = true
      ORDER BY u.first_name, u.last_name
    `);

    const users = usersResult.rows.map(user => ({
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      fullName: `${user.first_name} ${user.last_name}`,
      role: user.role
    }));

    res.json({
      success: true,
      data: {
        users
      }
    });

  } catch (error) {
    console.error('Get target users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users'
    });
  }
});

module.exports = router;
