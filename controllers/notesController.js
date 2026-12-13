const { ObjectId } = require('mongodb');
const { getDB } = require('../config/db');
const appEvents = require('../events/eventHandler');

/**
 * Format a MongoDB note document into a consistent API response object.
 */
function formatNote(note) {
  return {
    id: note._id.toString(),
    title: note.title,
    content: note.content,
    ownerId: note.ownerId,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt
  };
}

/**
 * Validate note ID, locate the note, and verify ownership.
 * Sends the appropriate HTTP error response and returns null on failure.
 */
async function findOwnedNote(req, res) {
  const { id } = req.params;

  if (!ObjectId.isValid(id)) {
    res.status(400).json({
      success: false,
      message: 'Invalid note ID format.'
    });
    return null;
  }

  const db = getDB();
  const note = await db.collection('notes').findOne({ _id: new ObjectId(id) });

  if (!note) {
    res.status(404).json({
      success: false,
      message: 'Note not found.'
    });
    return null;
  }

  if (note.ownerId !== req.user.userId) {
    res.status(403).json({
      success: false,
      message: 'Access denied. You can only access or modify your own notes.'
    });
    return null;
  }

  return note;
}

/**
 * GET /api/notes
 * Retrieve all notes belonging to the authenticated user.
 */
async function getNotes(req, res) {
  try {
    const db = getDB();
    const notes = await db
      .collection('notes')
      .find({ ownerId: req.user.userId })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      count: notes.length,
      notes: notes.map(formatNote)
    });
  } catch (error) {
    console.error('[NOTES] Fetch error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notes.'
    });
  }
}

/**
 * POST /api/notes
 * Create a new note owned by the authenticated user.
 */
async function createNote(req, res) {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Both title and content are required.'
      });
    }

    const now = new Date().toISOString();
    const newNote = {
      title,
      content,
      ownerId: req.user.userId,
      createdAt: now,
      updatedAt: now
    };

    const db = getDB();
    const result = await db.collection('notes').insertOne(newNote);
    const createdNote = { ...newNote, _id: result.insertedId };

    appEvents.emit('note:created', {
      noteId: result.insertedId.toString(),
      title: createdNote.title,
      ownerId: createdNote.ownerId
    });

    return res.status(201).json({
      success: true,
      message: 'Note created successfully.',
      note: formatNote(createdNote)
    });
  } catch (error) {
    console.error('[NOTES] Create error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to create note.'
    });
  }
}

/**
 * PUT /api/notes/:id
 * Update an existing note owned by the authenticated user.
 */
async function updateNote(req, res) {
  try {
    const existingNote = await findOwnedNote(req, res);
    if (!existingNote) {
      return;
    }

    const title =
      typeof req.body.title === 'string' ? req.body.title.trim() : existingNote.title;
    const content =
      typeof req.body.content === 'string' ? req.body.content.trim() : existingNote.content;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        message: 'Title and content cannot be empty.'
      });
    }

    const updatedAt = new Date().toISOString();
    const db = getDB();

    await db.collection('notes').updateOne(
      { _id: existingNote._id },
      { $set: { title, content, updatedAt } }
    );

    const updatedNote = {
      ...existingNote,
      title,
      content,
      updatedAt
    };

    return res.status(200).json({
      success: true,
      message: 'Note updated successfully.',
      note: formatNote(updatedNote)
    });
  } catch (error) {
    console.error('[NOTES] Update error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to update note.'
    });
  }
}

/**
 * DELETE /api/notes/:id
 * Delete a note owned by the authenticated user.
 */
async function deleteNote(req, res) {
  try {
    const existingNote = await findOwnedNote(req, res);
    if (!existingNote) {
      return;
    }

    const db = getDB();
    await db.collection('notes').deleteOne({ _id: existingNote._id });

    return res.status(200).json({
      success: true,
      message: 'Note deleted successfully.',
      deletedId: existingNote._id.toString()
    });
  } catch (error) {
    console.error('[NOTES] Delete error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete note.'
    });
  }
}

module.exports = {
  getNotes,
  createNote,
  updateNote,
  deleteNote
};
