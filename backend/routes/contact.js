const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const auth = require('../middleware/auth');

const router = express.Router();

// POST /api/contact - Submit contact form
router.post('/', [
    body('name').trim().isLength({ min: 2, max: 255 }).withMessage('Name must be between 2 and 255 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('subject').trim().isLength({ min: 5, max: 500 }).withMessage('Subject must be between 5 and 500 characters'),
    body('message').trim().isLength({ min: 10, max: 5000 }).withMessage('Message must be between 10 and 5000 characters')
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

        const { name, email, subject, message } = req.body;

        // Insert contact message
        const result = await query(
            `INSERT INTO contact_messages (name, email, subject, message) 
             VALUES ($1, $2, $3, $4) RETURNING id, created_at`,
            [name, email, subject, message]
        );

        res.status(201).json({
            success: true,
            message: 'Message submitted successfully',
            data: {
                id: result.rows[0].id,
                created_at: result.rows[0].created_at
            }
        });

    } catch (error) {
        console.error('Contact submission error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to submit message'
        });
    }
});

// GET /api/admin/messages - Get all contact messages (admin only)
router.get('/admin/messages', auth.requireRole(['admin', 'manager']), async (req, res) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;

        let whereClause = 'WHERE 1=1';
        let queryParams = [];

        if (status) {
            whereClause += ' AND status = $1';
            queryParams.push(status);
        }

        // Get messages with pagination
        const messagesQuery = `
            SELECT id, name, email, subject, message, status, created_at, updated_at
            FROM contact_messages 
            ${whereClause}
            ORDER BY created_at DESC 
            LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
        `;

        const messagesResult = await query(messagesQuery, [...queryParams, limit, offset]);

        // Get total count for pagination
        const countQuery = `
            SELECT COUNT(*) as total 
            FROM contact_messages 
            ${whereClause}
        `;
        const countResult = await query(countQuery, queryParams);

        res.json({
            success: true,
            data: {
                messages: messagesResult.rows,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: parseInt(countResult.rows[0].total),
                    pages: Math.ceil(countResult.rows[0].total / limit)
                }
            }
        });

    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve messages'
        });
    }
});

// PATCH /api/admin/messages/:id - Update message status (admin only)
router.patch('/admin/messages/:id', [
    auth.requireRole(['admin', 'manager']),
    body('status').isIn(['new', 'read', 'resolved']).withMessage('Invalid status')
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
        const { status } = req.body;

        const result = await query(
            `UPDATE contact_messages 
             SET status = $1, updated_at = CURRENT_TIMESTAMP 
             WHERE id = $2 
             RETURNING id, status, updated_at`,
            [status, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        res.json({
            success: true,
            message: 'Message status updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Update message error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update message'
        });
    }
});

// DELETE /api/admin/messages/:id - Delete message (admin only)
router.delete('/admin/messages/:id', auth.requireRole(['admin', 'manager']), async (req, res) => {
    try {
        const { id } = req.params;

        const result = await query(
            'DELETE FROM contact_messages WHERE id = $1 RETURNING id',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        res.json({
            success: true,
            message: 'Message deleted successfully'
        });

    } catch (error) {
        console.error('Delete message error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete message'
        });
    }
});

module.exports = router;
