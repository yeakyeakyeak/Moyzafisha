import express from 'express';
import pool from '../db/index.js';
import { authenticateToken, requireOrganizer, requireAdmin } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

// Create event request (organizer only)
router.post('/', authenticateToken, requireOrganizer, upload.fields([
  { name: 'documents', maxCount: 5 },
  { name: 'photos', maxCount: 10 }
]), async (req, res) => {
  const { 
    title, 
    description, 
    date, 
    latitude, 
    longitude, 
    address,
    price, 
    tickets_count,
    category 
  } = req.body;

  // Validation
  if (!title || !date || !latitude || !longitude) {
    return res.status(400).json({ 
      error: 'Title, date, and location coordinates are required' 
    });
  }

  try {
    // Get uploaded file paths
    const files = req.files || {};
    const documents = files.documents ? files.documents.map(f => `/uploads/${f.filename}`) : [];
    const photos = files.photos ? files.photos.map(f => `/uploads/${f.filename}`) : [];

    const result = await pool.query(
      `INSERT INTO event_requests 
       (organizer_id, title, description, date, latitude, longitude, address, price, tickets_count, category, documents, photos) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) 
       RETURNING *`,
      [
        req.user.id, 
        title, 
        description, 
        date, 
        latitude, 
        longitude, 
        address,
        price || 0, 
        tickets_count || 0,
        category,
        documents,
        photos
      ]
    );

    res.status(201).json({
      message: 'Event request created successfully',
      eventRequest: result.rows[0]
    });
  } catch (error) {
    console.error('Create event request error:', error);
    res.status(500).json({ error: 'Error creating event request' });
  }
});

// Get my event requests (organizer)
router.get('/my', authenticateToken, requireOrganizer, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT er.*, u.name as organizer_name, u.email as organizer_email
       FROM event_requests er
       JOIN users u ON er.organizer_id = u.id
       WHERE er.organizer_id = $1
       ORDER BY er.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get my requests error:', error);
    res.status(500).json({ error: 'Error fetching event requests' });
  }
});

// Get all event requests (admin only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  const { status } = req.query;
  
  try {
    let query = `
      SELECT er.*, u.name as organizer_name, u.email as organizer_email
      FROM event_requests er
      JOIN users u ON er.organizer_id = u.id
    `;
    const params = [];

    if (status) {
      query += ' WHERE er.status = $1';
      params.push(status);
    }

    query += ' ORDER BY er.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Get all requests error:', error);
    res.status(500).json({ error: 'Error fetching event requests' });
  }
});

// Get single event request
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT er.*, u.name as organizer_name, u.email as organizer_email
       FROM event_requests er
       JOIN users u ON er.organizer_id = u.id
       WHERE er.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event request not found' });
    }

    const eventRequest = result.rows[0];

    // Only allow organizer who created it or admin to view
    if (req.user.role !== 'admin' && eventRequest.organizer_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(eventRequest);
  } catch (error) {
    console.error('Get request error:', error);
    res.status(500).json({ error: 'Error fetching event request' });
  }
});

// Approve event request (admin only)
router.post('/:id/approve', authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get the event request
    const requestResult = await client.query(
      'SELECT * FROM event_requests WHERE id = $1 AND status = $2',
      [id, 'pending']
    );

    if (requestResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Pending event request not found' });
    }

    const eventRequest = requestResult.rows[0];

    // Update request status
    await client.query(
      `UPDATE event_requests SET status = 'approved', updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1`,
      [id]
    );

    // Create the event with first photo as image_url
    const imageUrl = eventRequest.photos && eventRequest.photos.length > 0 
      ? eventRequest.photos[0] 
      : null;
    
    const eventResult = await client.query(
      `INSERT INTO events 
       (organizer_id, request_id, title, description, date, latitude, longitude, address, price, tickets_count, category, image_url) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) 
       RETURNING *`,
      [
        eventRequest.organizer_id,
        eventRequest.id,
        eventRequest.title,
        eventRequest.description,
        eventRequest.date,
        eventRequest.latitude,
        eventRequest.longitude,
        eventRequest.address,
        eventRequest.price,
        eventRequest.tickets_count,
        eventRequest.category,
        imageUrl
      ]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Event request approved and event created',
      event: eventResult.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Approve request error:', error);
    res.status(500).json({ error: 'Error approving event request' });
  } finally {
    client.release();
  }
});

// Reject event request (admin only)
router.post('/:id/reject', authenticateToken, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  try {
    const result = await pool.query(
      `UPDATE event_requests 
       SET status = 'rejected', rejection_reason = $1, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2 AND status = 'pending'
       RETURNING *`,
      [reason, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pending event request not found' });
    }

    res.json({
      message: 'Event request rejected',
      eventRequest: result.rows[0]
    });
  } catch (error) {
    console.error('Reject request error:', error);
    res.status(500).json({ error: 'Error rejecting event request' });
  }
});

export default router;
