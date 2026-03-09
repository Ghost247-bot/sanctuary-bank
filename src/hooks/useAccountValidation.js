// ── ACCOUNT VALIDATION HOOK ─────────────────────────────────────────────────
import { useState, useCallback, useEffect } from 'react';
import { AccountValidationService } from '../validation/accountValidation.js';

export const useAccountValidation = () => {
  const [errors, setErrors] = useState({});
  const [warnings, setWarnings] = useState({});
  const [isValidating, setIsValidating] = useState(false);
  const [validationSummary, setValidationSummary] = useState('');

  // Clear all errors and warnings
  const clearValidation = useCallback(() => {
    setErrors({});
    setWarnings({});
    setValidationSummary('');
  }, []);

  // Clear specific field error
  const clearFieldError = useCallback((fieldName) => {
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[fieldName];
      return newErrors;
    });
  }, []);

  // Validate date of birth with real-time feedback
  const validateDateOfBirth = useCallback((dobString) => {
    const result = AccountValidationService.validateAgeRequirement(dobString);
    
    if (result.isValid) {
      clearFieldError('dateOfBirth');
      return {
        isValid: true,
        age: result.age,
        formattedDate: AccountValidationService.formatDateForDisplay(result.parsedDate)
      };
    } else {
      setErrors(prev => ({
        ...prev,
        dateOfBirth: result.error
      }));
      return {
        isValid: false,
        error: result.error,
        age: result.age
      };
    }
  }, [clearFieldError]);

  // Validate individual field
  const validateField = useCallback((fieldName, value) => {
    let result = { isValid: true, error: null };

    switch (fieldName) {
      case 'firstName':
        result = AccountValidationService.validateFirstName(value);
        break;
      case 'lastName':
        result = AccountValidationService.validateLastName(value);
        break;
      case 'email':
        result = AccountValidationService.validateEmail(value);
        break;
      case 'phone':
        result = AccountValidationService.validatePhone(value);
        break;
      case 'dateOfBirth':
        result = AccountValidationService.validateAgeRequirement(value);
        break;
      case 'ssn':
        result = AccountValidationService.validateSSN(value);
        break;
      case 'address':
        result = AccountValidationService.validateAddress(value);
        break;
      case 'password':
        result = AccountValidationService.validatePassword(value);
        break;
      case 'confirmPassword':
        // This needs the password value, so we'll handle it differently
        break;
      default:
        break;
    }

    if (result.isValid) {
      clearFieldError(fieldName);
    } else {
      setErrors(prev => ({
        ...prev,
        [fieldName]: result.error
      }));
    }

    return result;
  }, [clearFieldError]);

  // Validate password confirmation
  const validatePasswordConfirmation = useCallback((password, confirmPassword) => {
    const result = AccountValidationService.validatePasswordMatch(password, confirmPassword);
    
    if (result.isValid) {
      clearFieldError('confirmPassword');
    } else {
      setErrors(prev => ({
        ...prev,
        confirmPassword: result.error
      }));
    }

    return result;
  }, [clearFieldError]);

  // Validate entire form
  const validateForm = useCallback(async (formData) => {
    setIsValidating(true);
    
    try {
      const result = AccountValidationService.validateAccountCreation(formData);
      
      setErrors(result.errors);
      setWarnings(result.warnings);
      setValidationSummary(result.summary);
      
      return result;
    } catch (error) {
      console.error('Validation error:', error);
      const errorResult = {
        isValid: false,
        errors: { general: 'Validation failed. Please try again.' },
        warnings: {},
        summary: 'Validation error occurred'
      };
      
      setErrors(errorResult.errors);
      setValidationSummary(errorResult.summary);
      
      return errorResult;
    } finally {
      setIsValidating(false);
    }
  }, []);

  // Check if form is valid (no errors)
  const isFormValid = useCallback(() => {
    return Object.keys(errors).length === 0;
  }, [errors]);

  // Get error for specific field
  const getFieldError = useCallback((fieldName) => {
    return errors[fieldName] || null;
  }, [errors]);

  // Get warning for specific field
  const getFieldWarning = useCallback((fieldName) => {
    return warnings[fieldName] || null;
  }, [warnings]);

  // Check if specific field has error
  const hasFieldError = useCallback((fieldName) => {
    return !!errors[fieldName];
  }, [errors]);

  // Check if specific field has warning
  const hasFieldWarning = useCallback((fieldName) => {
    return !!warnings[fieldName];
  }, [warnings]);

  // Format phone number as user types
  const formatPhoneNumber = useCallback((value) => {
    const cleaned = value.replace(/\D/g, '');
    
    if (cleaned.length === 0) return '';
    if (cleaned.length <= 3) return cleaned;
    if (cleaned.length <= 6) return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
  }, []);

  // Format SSN as user types
  const formatSSN = useCallback((value) => {
    const cleaned = value.replace(/\D/g, '');
    
    if (cleaned.length === 0) return '';
    if (cleaned.length <= 3) return cleaned;
    if (cleaned.length <= 5) return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 5)}-${cleaned.slice(5, 9)}`;
  }, []);

  // Format date of birth as user types
  const formatDateOfBirth = useCallback((value) => {
    const cleaned = value.replace(/\D/g, '');
    
    if (cleaned.length === 0) return '';
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 4) return `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`;
    return `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4, 8)}`;
  }, []);

  // Auto-format input values
  const formatInputValue = useCallback((fieldName, value) => {
    switch (fieldName) {
      case 'phone':
        return formatPhoneNumber(value);
      case 'ssn':
        return formatSSN(value);
      case 'dateOfBirth':
        return formatDateOfBirth(value);
      default:
        return value;
    }
  }, [formatPhoneNumber, formatSSN, formatDateOfBirth]);

  // Get password strength indicator
  const getPasswordStrength = useCallback((password) => {
    if (!password) return { score: 0, label: 'Very Weak', color: '#ef4444' };

    let score = 0;
    const checks = {
      length: password.length >= 8,
      length12: password.length >= 12,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      numbers: /\d/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
      noCommon: !/password|123456|qwerty/i.test(password)
    };

    // Calculate score
    Object.values(checks).forEach(passed => {
      if (passed) score++;
    });

    if (password.length >= 16) score++; // Bonus for long passwords

    // Determine strength label and color
    let label, color;
    if (score <= 2) {
      label = 'Very Weak';
      color = '#ef4444';
    } else if (score <= 4) {
      label = 'Weak';
      color = '#f59e0b';
    } else if (score <= 6) {
      label = 'Fair';
      color = '#eab308';
    } else if (score <= 8) {
      label = 'Good';
      color = '#22c55e';
    } else {
      label = 'Strong';
      color = '#059669';
    }

    return { score, label, color, checks };
  }, []);

  return {
    // State
    errors,
    warnings,
    isValidating,
    validationSummary,
    
    // Validation methods
    validateField,
    validateDateOfBirth,
    validatePasswordConfirmation,
    validateForm,
    
    // Utility methods
    clearValidation,
    clearFieldError,
    isFormValid,
    getFieldError,
    getFieldWarning,
    hasFieldError,
    hasFieldWarning,
    
    // Formatting methods
    formatInputValue,
    formatPhoneNumber,
    formatSSN,
    formatDateOfBirth,
    
    // Password strength
    getPasswordStrength
  };
};

export default useAccountValidation;
