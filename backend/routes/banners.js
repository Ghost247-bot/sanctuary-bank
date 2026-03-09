const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/banners - Get active banners for dashboard
router.get('/', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

        const result = await query(
            `SELECT id, title, description, image_url, link_url, position
             FROM dashboard_banners 
             WHERE active_status = true 
             AND (start_date IS NULL OR start_date <= $1)
             AND (end_date IS NULL OR end_date >= $1)
             ORDER BY position ASC, created_at DESC`,
            [today]
        );

        res.json({
            success: true,
            data: {
                banners: result.rows
            }
        });

    } catch (error) {
        console.error('Get banners error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve banners'
        });
    }
});

// GET /api/admin/banners - Get all banners (admin only)
router.get('/admin/banners', auth.requireRole(['admin', 'manager']), async (req, res) => {
    try {
        const { page = 1, limit = 20, active_status } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = 'WHERE 1=1';
        let queryParams = [];

        if (active_status !== undefined) {
            whereClause += ' AND active_status = $1';
            queryParams.push(active_status === 'true');
        }

        const bannersQuery = `
            SELECT id, title, description, image_url, link_url, position, active_status, 
                   start_date, end_date, created_at, updated_at
            FROM dashboard_banners 
            ${whereClause}
            ORDER BY position ASC, created_at DESC 
            LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
        `;

        const bannersResult = await query(bannersQuery, [...queryParams, limit, offset]);

        const countQuery = `
            SELECT COUNT(*) as total 
            FROM dashboard_banners 
            ${whereClause}
        `;
        const countResult = await query(countQuery, queryParams);

        res.json({
            success: true,
            data: {
                banners: bannersResult.rows,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: parseInt(countResult.rows[0].total),
                    pages: Math.ceil(countResult.rows[0].total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get admin banners error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve banners'
        });
    }
});

// POST /api/admin/banners - Create new banner (admin only)
router.post('/admin/banners', [
    auth.requireRole(['admin', 'manager']),
    body('title').trim().isLength({ min: 2, max: 255 }).withMessage('Title must be between 2 and 255 characters'),
    body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description too long'),
    body('image_url').optional().isURL().withMessage('Invalid image URL'),
    body('link_url').optional().isURL().withMessage('Invalid link URL'),
    body('position').optional().isInt({ min: 1 }).withMessage('Position must be a positive integer'),
    body('start_date').optional().isISO8601().withMessage('Invalid start date'),
    body('end_date').optional().isISO8601().withMessage('Invalid end date')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { title, description, image_url, link_url, position, start_date, end_date } = req.body;

        // Validate date range
        if (start_date && end_date && new Date(start_date) > new Date(end_date)) {
            return res.status(400).json({
                success: false,
                message: 'Start date must be before end date'
            });
        }

        const result = await query(
            `INSERT INTO dashboard_banners 
             (title, description, image_url, link_url, position, start_date, end_date) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) 
             RETURNING id, created_at`,
            [title, description, image_url, link_url, position || 1, start_date, end_date]
        );

        res.status(201).json({
            success: true,
            message: 'Banner created successfully',
            data: {
                id: result.rows[0].id,
                created_at: result.rows[0].created_at
            }
        });

    } catch (error) {
        console.error('Create banner error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create banner'
        });
    }
});

// PATCH /api/admin/banners/:id - Update banner (admin only)
router.patch('/admin/banners/:id', [
    auth.requireRole(['admin', 'manager']),
    body('title').optional().trim().isLength({ min: 2, max: 255 }).withMessage('Title must be between 2 and 255 characters'),
    body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description too long'),
    body('image_url').optional().isURL().withMessage('Invalid image URL'),
    body('link_url').optional().isURL().withMessage('Invalid link URL'),
    body('position').optional().isInt({ min: 1 }).withMessage('Position must be a positive integer'),
    body('active_status').optional().isBoolean().withMessage('Active status must be boolean'),
    body('start_date').optional().isISO8601().withMessage('Invalid start date'),
    body('end_date').optional().isISO8601().withMessage('Invalid end date')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Validation failed',
                errors: errors.array()
            });
        }

        const { id } = req.params;
        const updates = req.body;

        // Validate date range if both dates provided
        if (updates.start_date && updates.end_date && new Date(updates.start_date) > new Date(updates.end_date)) {
            return res.status(400).json({
                success: false,
                message: 'Start date must be before end date'
            });
        }

        // Build dynamic update query
        const updateFields = [];
        const updateValues = [];
        let paramCount = 0;

        const allowedFields = ['title', 'description', 'image_url', 'link_url', 'position', 'active_status', 'start_date', 'end_date'];
        
        for (const field of allowedFields) {
            if (updates[field] !== undefined) {
                updateFields.push(`${field} = $${++paramCount}`);
                updateValues.push(updates[field]);
            }
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No valid fields to update'
            });
        }

        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        updateValues.push(id);

        const updateQuery = `
            UPDATE dashboard_banners 
            SET ${updateFields.join(', ')}
            WHERE id = $${++paramCount}
            RETURNING id, updated_at
        `;

        const result = await query(updateQuery, updateValues);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Banner not found'
            });
        }

        res.json({
            success: true,
            message: 'Banner updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Update banner error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update banner'
        });
    }
});

// DELETE /api/admin/banners/:id - Delete banner (admin only)
router.delete('/admin/banners/:id', auth.requireRole(['admin', 'manager']), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await query(
            'DELETE FROM dashboard_banners WHERE id = $1 RETURNING id, title',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Banner not found'
            });
        }

        res.json({
            success: true,
            message: 'Banner deleted successfully',
            data: {
                title: result.rows[0].title
            }
        });

    } catch (error) {
        console.error('Delete banner error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete banner'
        });
    }
});

module.exports = router;
