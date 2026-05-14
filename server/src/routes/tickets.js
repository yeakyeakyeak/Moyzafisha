import express from 'express';
import QRCode from 'qrcode';
import pool from '../db/index.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import crypto from 'crypto';

const router = express.Router();

// Generate unique ticket code
const generateTicketCode = () => {
  return crypto.randomBytes(16).toString('hex');
};

// Purchase ticket
router.post('/purchase', authenticateToken, async (req, res) => {
  const { event_id } = req.body;

  if (!event_id) {
    return res.status(400).json({ error: 'Event ID is required' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get event and check availability
    const eventResult = await client.query(
      `SELECT * FROM events WHERE id = $1 AND status = 'active' FOR UPDATE`,
      [event_id]
    );

    if (eventResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Event not found or not active' });
    }

    const event = eventResult.rows[0];

    // Check if tickets are available
    if (event.tickets_sold >= event.tickets_count) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'No tickets available' });
    }

    // Check if user already has a ticket for this event
    const existingTicket = await client.query(
      `SELECT id FROM tickets WHERE user_id = $1 AND event_id = $2 AND status != 'cancelled'`,
      [req.user.id, event_id]
    );

    if (existingTicket.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'You already have a ticket for this event' });
    }

    // Generate ticket code and QR
    const ticketCode = generateTicketCode();
    const qrData = JSON.stringify({
      ticketCode,
      eventId: event_id,
      userId: req.user.id,
      eventTitle: event.title,
      eventDate: event.date
    });

    const qrCode = await QRCode.toDataURL(qrData);

    // Create ticket
    const ticketResult = await client.query(
      `INSERT INTO tickets (user_id, event_id, qr_code) 
       VALUES ($1, $2, $3) 
       RETURNING *`,
      [req.user.id, event_id, qrCode]
    );

    // Update tickets sold
    await client.query(
      `UPDATE events SET tickets_sold = tickets_sold + 1 WHERE id = $1`,
      [event_id]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Ticket purchased successfully',
      ticket: {
        ...ticketResult.rows[0],
        event_title: event.title,
        event_date: event.date
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Purchase ticket error:', error);
    res.status(500).json({ error: 'Error purchasing ticket' });
  } finally {
    client.release();
  }
});

// Get my tickets
router.get('/my', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT t.*, 
              e.title as event_title, 
              e.description as event_description,
              e.date as event_date, 
              e.latitude as event_latitude,
              e.longitude as event_longitude,
              e.address as event_address,
              e.status as event_status
       FROM tickets t
       JOIN events e ON t.event_id = e.id
       WHERE t.user_id = $1
       ORDER BY e.date ASC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get my tickets error:', error);
    res.status(500).json({ error: 'Error fetching tickets' });
  }
});

// Get single ticket
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT t.*, 
              e.title as event_title, 
              e.description as event_description,
              e.date as event_date, 
              e.latitude as event_latitude,
              e.longitude as event_longitude,
              e.address as event_address
       FROM tickets t
       JOIN events e ON t.event_id = e.id
       WHERE t.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const ticket = result.rows[0];

    // Only allow ticket owner or admin to view
    if (req.user.role !== 'admin' && ticket.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(ticket);
  } catch (error) {
    console.error('Get ticket error:', error);
    res.status(500).json({ error: 'Error fetching ticket' });
  }
});

// Mark ticket as used (admin only - for scanning)
router.post('/:id/use', authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `UPDATE tickets 
       SET status = 'used', used_at = CURRENT_TIMESTAMP 
       WHERE id = $1 AND status = 'active'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Active ticket not found' });
    }

    res.json({
      message: 'Ticket marked as used',
      ticket: result.rows[0]
    });
  } catch (error) {
    console.error('Use ticket error:', error);
    res.status(500).json({ error: 'Error updating ticket' });
  }
});

// Cancel ticket
router.post('/:id/cancel', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get ticket
    const ticketResult = await client.query(
      `SELECT * FROM tickets WHERE id = $1 AND status = 'active' FOR UPDATE`,
      [id]
    );

    if (ticketResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Active ticket not found' });
    }

    const ticket = ticketResult.rows[0];

    // Only allow ticket owner or admin to cancel
    if (req.user.role !== 'admin' && ticket.user_id !== req.user.id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update ticket status
    await client.query(
      `UPDATE tickets SET status = 'cancelled' WHERE id = $1`,
      [id]
    );

    // Decrease tickets sold
    await client.query(
      `UPDATE events SET tickets_sold = tickets_sold - 1 WHERE id = $1`,
      [ticket.event_id]
    );

    await client.query('COMMIT');

    res.json({ message: 'Ticket cancelled successfully' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Cancel ticket error:', error);
    res.status(500).json({ error: 'Error cancelling ticket' });
  } finally {
    client.release();
  }
});

export default router;
