const express = require('express');
const { validate, schemas } = require('./middleware/validation');

// Create a simple test endpoint to debug validation
const testValidation = (req, res) => {
  console.log('=== DEBUG: Request Body ===');
  console.log('Raw body:', req.body);
  console.log('JSON parsed:', JSON.stringify(req.body, null, 2));
  
  // Test validation
  const { error, value } = schemas.register.validate(req.body);
  
  console.log('=== DEBUG: Validation Result ===');
  if (error) {
    console.log('Validation error:', error.message);
    console.log('Validation details:', error.details);
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      details: error.details
    });
  }
  
  console.log('Validation passed!');
  console.log('Validated data:', JSON.stringify(value, null, 2));
  
  res.json({
    success: true,
    message: 'Validation successful',
    data: value
  });
};

module.exports = testValidation;
