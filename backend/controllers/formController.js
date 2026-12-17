const crypto = require('crypto');
const mongoose = require('mongoose');
const Form = require('../models/Form');
const Response = require('../models/Response');

const ALLOWED_TYPES = new Set(['short_text', 'long_text', 'multiple_choice', 'checkboxes', 'dropdown']);
const CHOICE_TYPES = new Set(['multiple_choice', 'checkboxes', 'dropdown']);

function sanitizeQuestions(rawQuestions) {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { error: 'At least one question is required' };
  }

  const sanitized = [];
  for (let i = 0; i < rawQuestions.length; i += 1) {
    const q = rawQuestions[i] || {};
    const text = typeof q.text === 'string' ? q.text.trim() : '';
    if (!text) {
      return { error: `Question ${i + 1} must have text` };
    }
    if (!ALLOWED_TYPES.has(q.type)) {
      return { error: `Question ${i + 1} has an unsupported type` };
    }

    let options = [];
    if (CHOICE_TYPES.has(q.type)) {
      options = Array.isArray(q.options)
        ? q.options.map((opt) => (typeof opt === 'string' ? opt.trim() : '')).filter(Boolean)
        : [];
      if (options.length === 0) {
        return { error: `Question "${text}" must have at least one non-empty option` };
      }
    }

    sanitized.push({
      id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : crypto.randomUUID(),
      type: q.type,
      text,
      options,
      required: Boolean(q.required),
    });
  }

  return { questions: sanitized };
}

// @desc    Create a new form
// @route   POST /api/forms
// @access  Private (Creator)
const createForm = async (req, res) => {
  try {
    if (req.user.role !== 'creator') {
      return res.status(403).json({ message: 'Only creators can create forms' });
    }

    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (!title) {
      return res.status(400).json({ message: 'Form title is required' });
    }

    const { questions, error } = sanitizeQuestions(req.body.questions);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const form = await Form.create({
      creator: req.user.id,
      title,
      description,
      questions,
      isAcceptingResponses: req.body.isAcceptingResponses !== false,
    });

    return res.status(201).json(form);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get all forms for current user with response counts
// @route   GET /api/forms
// @access  Private
const getForms = async (req, res) => {
  try {
    const query = req.user.role === 'creator'
      ? { creator: req.user.id }
      : { isAcceptingResponses: true };

    const forms = await Form.find(query).sort({ updatedAt: -1 }).lean();
    if (forms.length === 0) {
      return res.json([]);
    }

    const formIds = forms.map((f) => f._id);
    const counts = await Response.aggregate([
      { $match: { form: { $in: formIds } } },
      { $group: { _id: '$form', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

    const enriched = forms.map((form) => ({
      ...form,
      responseCount: countMap.get(form._id.toString()) || 0,
    }));

    return res.json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get form by ID
// @route   GET /api/forms/:id
// @access  Public
const getFormById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const form = await Form.findById(req.params.id).lean();
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }

    return res.json(form);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Update form
// @route   PUT /api/forms/:id
// @access  Private (Creator)
const updateForm = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const form = await Form.findById(req.params.id);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }
    if (form.creator.toString() !== req.user.id) {
      return res.status(403).json({ message: 'User not authorized to update this form' });
    }

    const updates = {};
    if (req.body.title !== undefined) {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      if (!title) {
        return res.status(400).json({ message: 'Form title cannot be empty' });
      }
      updates.title = title;
    }
    if (req.body.description !== undefined) {
      updates.description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    }
    if (req.body.questions !== undefined) {
      const { questions, error } = sanitizeQuestions(req.body.questions);
      if (error) {
        return res.status(400).json({ message: error });
      }
      updates.questions = questions;
    }
    if (req.body.isAcceptingResponses !== undefined) {
      updates.isAcceptingResponses = Boolean(req.body.isAcceptingResponses);
    }

    const updatedForm = await Form.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.json(updatedForm);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Delete form and its responses
// @route   DELETE /api/forms/:id
// @access  Private (Creator)
const deleteForm = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const form = await Form.findById(req.params.id);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }
    if (form.creator.toString() !== req.user.id) {
      return res.status(403).json({ message: 'User not authorized to delete this form' });
    }

    await Response.deleteMany({ form: form._id });
    await form.deleteOne();

    return res.json({ id: req.params.id });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createForm,
  getForms,
  getFormById,
  updateForm,
  deleteForm,
};
