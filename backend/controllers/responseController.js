const mongoose = require('mongoose');
const Response = require('../models/Response');
const Form = require('../models/Form');

function hasValidAnswer(question, value) {
  if (question.type === 'checkboxes') {
    return Array.isArray(value) && value.length > 0;
  }
  return typeof value === 'string' && value.trim() !== '';
}

// @desc    Submit a response
// @route   POST /api/responses
// @access  Public
const submitResponse = async (req, res) => {
  try {
    const { formId, answers } = req.body;
    if (!mongoose.Types.ObjectId.isValid(formId)) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const form = await Form.findById(formId);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }
    if (!form.isAcceptingResponses) {
      return res.status(400).json({ message: 'This form is no longer accepting responses' });
    }

    const answerList = Array.isArray(answers) ? answers : [];
    const answerMap = new Map();
    for (const item of answerList) {
      if (item && typeof item.questionId === 'string') {
        answerMap.set(item.questionId, item.value);
      }
    }

    const sanitizedAnswers = [];
    for (const question of form.questions) {
      const rawValue = answerMap.get(question.id);
      if (question.required && !hasValidAnswer(question, rawValue)) {
        return res.status(400).json({ message: `Please answer required question: "${question.text}"` });
      }

      if (question.type === 'checkboxes') {
        if (Array.isArray(rawValue) && rawValue.length > 0) {
          sanitizedAnswers.push({
            questionId: question.id,
            value: rawValue.map((v) => String(v).trim()).filter(Boolean),
          });
        }
      } else if (typeof rawValue === 'string' && rawValue.trim() !== '') {
        sanitizedAnswers.push({
          questionId: question.id,
          value: rawValue.trim(),
        });
      }
    }

    const response = await Response.create({
      form: formId,
      answers: sanitizedAnswers,
    });

    return res.status(201).json(response);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Get responses for a form
// @route   GET /api/responses/:formId
// @access  Private (Creator only)
const getFormResponses = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.formId)) {
      return res.status(404).json({ message: 'Form not found' });
    }

    const form = await Form.findById(req.params.formId);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }
    if (form.creator.toString() !== req.user.id) {
      return res.status(403).json({ message: 'User not authorized to view these responses' });
    }

    const responses = await Response.find({ form: req.params.formId }).sort({ createdAt: -1 });
    return res.json(responses);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a single response
// @route   DELETE /api/responses/:formId/:responseId
// @access  Private (Creator only)
const deleteResponse = async (req, res) => {
  try {
    const { formId, responseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(formId) || !mongoose.Types.ObjectId.isValid(responseId)) {
      return res.status(404).json({ message: 'Response not found' });
    }

    const form = await Form.findById(formId);
    if (!form) {
      return res.status(404).json({ message: 'Form not found' });
    }
    if (form.creator.toString() !== req.user.id) {
      return res.status(403).json({ message: 'User not authorized to delete responses' });
    }

    const deleted = await Response.findOneAndDelete({ _id: responseId, form: formId });
    if (!deleted) {
      return res.status(404).json({ message: 'Response not found' });
    }

    return res.json({ id: responseId });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  submitResponse,
  getFormResponses,
  deleteResponse,
};
