const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// POST /api/newsletter/subscribe - Subscribe to newsletter
router.post('/subscribe', [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('source_page').optional().isLength({ max: 100 }).withMessage('Source page too long')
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

        const { email, source_page } = req.body;

        // Check if already subscribed
        const existing = await query(
            'SELECT id, status FROM newsletter_subscribers WHERE email = $1',
            [email]
        );

        if (existing.rows.length > 0) {
            const subscriber = existing.rows[0];
            
            if (subscriber.status === 'active') {
                return res.status(409).json({
                    success: false,
                    message: 'Email already subscribed'
                });
            } else {
                // Reactivate unsubscribed user
                await query(
                    `UPDATE newsletter_subscribers 
                     SET status = 'active', source_page = $1, updated_at = CURRENT_TIMESTAMP 
                     WHERE id = $2`,
                    [source_page || 'direct', subscriber.id]
                );

                return res.json({
                    success: true,
                    message: 'Subscription reactivated successfully'
                });
            }
        }

        // Add new subscriber
        const result = await query(
            `INSERT INTO newsletter_subscribers (email, source_page) 
             VALUES ($1, $2) RETURNING id, subscribed_at`,
            [email, source_page || 'direct']
        );

        res.status(201).json({
            success: true,
            message: 'Subscription successful',
            data: {
                id: result.rows[0].id,
                subscribed_at: result.rows[0].subscribed_at
            }
        });

    } catch (error) {
        console.error('Newsletter subscription error:', error);
        
        // Handle unique constraint violation
        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Email already subscribed'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to subscribe'
        });
    }
});

// POST /api/newsletter/unsubscribe - Unsubscribe from newsletter
router.post('/unsubscribe', [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required')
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

        const { email } = req.body;

        const result = await query(
            `UPDATE newsletter_subscribers 
             SET status = 'unsubscribed', updated_at = CURRENT_TIMESTAMP 
             WHERE email = $1 AND status = 'active'
             RETURNING id`,
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Active subscription not found'
            });
        }

        res.json({
            success: true,
            message: 'Unsubscribed successfully'
        });

    } catch (error) {
        console.error('Newsletter unsubscribe error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to unsubscribe'
        });
    }
});

// GET /api/admin/newsletter - Get all subscribers (admin only)
router.get('/admin/newsletter', auth.requireRole(['admin', 'manager']), async (req, res) => {
    try {
        const { status, page = 1, limit = 50, export: exportFormat } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = 'WHERE 1=1';
        let queryParams = [];

        if (status) {
            whereClause += ' AND status = $1';
            queryParams.push(status);
        }

        // Get subscribers with pagination
        const subscribersQuery = `
            SELECT id, email, status, source_page, subscribed_at, updated_at
            FROM newsletter_subscribers 
            ${whereClause}
            ORDER BY subscribed_at DESC 
            LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
        `;

        const subscribersResult = await query(subscribersQuery, [...queryParams, limit, offset]);

        // Get total count
        const countQuery = `
            SELECT COUNT(*) as total 
            FROM newsletter_subscribers 
            ${whereClause}
        `;
        const countResult = await query(countQuery, queryParams);

        // If export format requested
        if (exportFormat === 'csv') {
            const csvHeader = 'Email,Status,Source Page,Subscribed At\n';
            const csvData = subscribersResult.rows.map(row => 
                `"${row.email}","${row.status}","${row.source_page || ''}","${row.subscribed_at}"`
            ).join('\n');

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="newsletter_subscribers.csv"');
            return res.send(csvHeader + csvData);
        }

        res.json({
            success: true,
            data: {
                subscribers: subscribersResult.rows,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: parseInt(countResult.rows[0].total),
                    pages: Math.ceil(countResult.rows[0].total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get newsletter subscribers error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve subscribers'
        });
    }
});

// DELETE /api/admin/newsletter/:id - Remove subscriber (admin only)
router.delete('/admin/newsletter/:id', auth.requireRole(['admin', 'manager']), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await query(
            'DELETE FROM newsletter_subscribers WHERE id = $1 RETURNING id, email',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Subscriber not found'
            });
        }

        res.json({
            success: true,
            message: 'Subscriber removed successfully',
            data: {
                email: result.rows[0].email
            }
        });

    } catch (error) {
        console.error('Delete subscriber error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to remove subscriber'
        });
    }
});

module.exports = router;
