// ── ACCOUNT CREATION VALIDATION ─────────────────────────────────────────────
export class AccountValidationService {
  
  // ── DATE OF BIRTH VALIDATION ───────────────────────────────────────────────
  
  /**
   * Validates date of birth format and calculates age
   * @param {string} dobString - Date string in MM/DD/YYYY format
   * @returns {Object} Validation result with isValid, age, and error message
   */
  static validateDateOfBirth(dobString) {
    // Check if input is provided
    if (!dobString || typeof dobString !== 'string') {
      return {
        isValid: false,
        error: 'Date of birth is required',
        age: null,
        parsedDate: null
      };
    }

    // Trim whitespace
    const cleanDob = dobString.trim();
    
    // Check format using regex (MM/DD/YYYY)
    const dateRegex = /^(0[1-9]|1[0-2])\/(0[1-9]|[12][0-9]|3[01])\/(19|20)\d{2}$/;
    
    if (!dateRegex.test(cleanDob)) {
      return {
        isValid: false,
        error: 'Date must be in MM/DD/YYYY format (e.g., 09/15/1990)',
        age: null,
        parsedDate: null
      };
    }

    // Parse the date components
    const [monthStr, dayStr, yearStr] = cleanDob.split('/');
    const month = parseInt(monthStr, 10);
    const day = parseInt(dayStr, 10);
    const year = parseInt(yearStr, 10);

    // Validate year range (reasonable birth years)
    const currentYear = new Date().getFullYear();
    const minYear = currentYear - 120; // No one older than 120
    const maxYear = currentYear - 18; // Must be at least 18 years old

    if (year < minYear || year > maxYear) {
      return {
        isValid: false,
        error: `Year must be between ${minYear} and ${maxYear}`,
        age: null,
        parsedDate: null
      };
    }

    // Create date object and validate it handles invalid dates like 02/30/2020
    const parsedDate = new Date(year, month - 1, day);
    
    // Check if the date is valid (handles month overflow, invalid days, etc.)
    if (parsedDate.getFullYear() !== year || 
        parsedDate.getMonth() !== month - 1 || 
        parsedDate.getDate() !== day) {
      return {
        isValid: false,
        error: 'Invalid date. Please check the month, day, and year.',
        age: null,
        parsedDate: null
      };
    }

    // Check if date is in the future
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Set to start of day for accurate comparison
    parsedDate.setHours(0, 0, 0, 0);

    if (parsedDate > today) {
      return {
        isValid: false,
        error: 'Date of birth cannot be in the future',
        age: null,
        parsedDate: null
      };
    }

    // Calculate age with leap year consideration
    const age = this.calculateAge(parsedDate);

    return {
      isValid: true,
      error: null,
      age,
      parsedDate
    };
  }

  /**
   * Calculates age from birth date with leap year handling
   * @param {Date} birthDate - Date of birth
   * @returns {number} Age in years
   */
  static calculateAge(birthDate) {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    // Adjust age if birthday hasn't occurred this year yet
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  }

  /**
   * Validates that user is at least 18 years old
   * @param {string} dobString - Date string in MM/DD/YYYY format
   * @returns {Object} Validation result
   */
  static validateAgeRequirement(dobString) {
    const dobValidation = this.validateDateOfBirth(dobString);
    
    if (!dobValidation.isValid) {
      return dobValidation;
    }

    if (dobValidation.age < 18) {
      return {
        isValid: false,
        error: `You must be at least 18 years old to create an account. Your age is ${dobValidation.age}.`,
        age: dobValidation.age,
        parsedDate: dobValidation.parsedDate
      };
    }

    return {
      isValid: true,
      error: null,
      age: dobValidation.age,
      parsedDate: dobValidation.parsedDate
    };
  }

  // ── COMPREHENSIVE ACCOUNT VALIDATION ───────────────────────────────────────

  /**
   * Validates all account creation fields
   * @param {Object} accountData - Account data object
   * @returns {Object} Comprehensive validation result
   */
  static validateAccountCreation(accountData) {
    const errors = {};
    const warnings = {};

    // Validate first name
    const firstNameValidation = this.validateFirstName(accountData.firstName);
    if (!firstNameValidation.isValid) {
      errors.firstName = firstNameValidation.error;
    }

    // Validate last name
    const lastNameValidation = this.validateLastName(accountData.lastName);
    if (!lastNameValidation.isValid) {
      errors.lastName = lastNameValidation.error;
    }

    // Validate email
    const emailValidation = this.validateEmail(accountData.email);
    if (!emailValidation.isValid) {
      errors.email = emailValidation.error;
    }

    // Validate phone
    const phoneValidation = this.validatePhone(accountData.phone);
    if (!phoneValidation.isValid) {
      errors.phone = phoneValidation.error;
    } else if (phoneValidation.warning) {
      warnings.phone = phoneValidation.warning;
    }

    // Validate date of birth with age requirement
    const dobValidation = this.validateAgeRequirement(accountData.dateOfBirth);
    if (!dobValidation.isValid) {
      errors.dateOfBirth = dobValidation.error;
    }

    // Validate SSN if provided
    if (accountData.ssn) {
      const ssnValidation = this.validateSSN(accountData.ssn);
      if (!ssnValidation.isValid) {
        errors.ssn = ssnValidation.error;
      }
    }

    // Validate address if provided
    if (accountData.address) {
      const addressValidation = this.validateAddress(accountData.address);
      if (!addressValidation.isValid) {
        errors.address = addressValidation.error;
      }
    }

    // Validate password
    const passwordValidation = this.validatePassword(accountData.password);
    if (!passwordValidation.isValid) {
      errors.password = passwordValidation.error;
    }

    // Validate password confirmation
    if (accountData.password && accountData.confirmPassword) {
      const passwordMatchValidation = this.validatePasswordMatch(
        accountData.password, 
        accountData.confirmPassword
      );
      if (!passwordMatchValidation.isValid) {
        errors.confirmPassword = passwordMatchValidation.error;
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
      warnings,
      summary: this.generateValidationSummary(errors, warnings)
    };
  }

  // ── INDIVIDUAL FIELD VALIDATORS ─────────────────────────────────────────────

  /**
   * Validates first name
   */
  static validateFirstName(firstName) {
    if (!firstName || typeof firstName !== 'string') {
      return { isValid: false, error: 'First name is required' };
    }

    const cleanName = firstName.trim();
    
    if (cleanName.length === 0) {
      return { isValid: false, error: 'First name cannot be empty' };
    }

    if (cleanName.length < 2) {
      return { isValid: false, error: 'First name must be at least 2 characters long' };
    }

    if (cleanName.length > 50) {
      return { isValid: false, error: 'First name cannot exceed 50 characters' };
    }

    // Allow letters, hyphens, apostrophes, and spaces
    const nameRegex = /^[a-zA-Z\s'-]+$/;
    if (!nameRegex.test(cleanName)) {
      return { 
        isValid: false, 
        error: 'First name can only contain letters, spaces, hyphens, and apostrophes' 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates last name
   */
  static validateLastName(lastName) {
    if (!lastName || typeof lastName !== 'string') {
      return { isValid: false, error: 'Last name is required' };
    }

    const cleanName = lastName.trim();
    
    if (cleanName.length === 0) {
      return { isValid: false, error: 'Last name cannot be empty' };
    }

    if (cleanName.length < 2) {
      return { isValid: false, error: 'Last name must be at least 2 characters long' };
    }

    if (cleanName.length > 50) {
      return { isValid: false, error: 'Last name cannot exceed 50 characters' };
    }

    const nameRegex = /^[a-zA-Z\s'-]+$/;
    if (!nameRegex.test(cleanName)) {
      return { 
        isValid: false, 
        error: 'Last name can only contain letters, spaces, hyphens, and apostrophes' 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates email address
   */
  static validateEmail(email) {
    if (!email || typeof email !== 'string') {
      return { isValid: false, error: 'Email address is required' };
    }

    const cleanEmail = email.trim().toLowerCase();
    
    if (cleanEmail.length === 0) {
      return { isValid: false, error: 'Email address cannot be empty' };
    }

    // RFC 5322 compliant email regex (simplified for practical use)
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    
    if (!emailRegex.test(cleanEmail)) {
      return { isValid: false, error: 'Please enter a valid email address' };
    }

    // Check for common typos
    const commonTypos = [
      'gmial.com', 'gamil.com', 'gmail.co', 'yahoo.co', 'hotmail.co',
      'outlook.co', 'aol.co', 'iclod.com', 'gmail.con'
    ];
    
    const domain = cleanEmail.split('@')[1];
    if (commonTypos.includes(domain)) {
      return { 
        isValid: false, 
        error: `Did you mean ${domain.replace('.co', '.com')}? Please check your email address.` 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates phone number
   */
  static validatePhone(phone) {
    if (!phone || typeof phone !== 'string') {
      return { isValid: false, error: 'Phone number is required' };
    }

    const cleanPhone = phone.trim();
    
    if (cleanPhone.length === 0) {
      return { isValid: false, error: 'Phone number cannot be empty' };
    }

    // Remove all non-digit characters
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    
    if (digitsOnly.length !== 10) {
      return { 
        isValid: false, 
        error: 'Phone number must contain exactly 10 digits' 
      };
    }

    // Check if all digits are the same (obviously invalid)
    if (/^(\d)\1{9}$/.test(digitsOnly)) {
      return { 
        isValid: false, 
        error: 'Please enter a valid phone number' 
      };
    }

    // Check for invalid area codes
    const invalidAreaCodes = ['000', '555'];
    const areaCode = digitsOnly.substring(0, 3);
    
    if (invalidAreaCodes.includes(areaCode)) {
      return { 
        isValid: false, 
        error: 'Please enter a valid phone number' 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates Social Security Number
   */
  static validateSSN(ssn) {
    if (!ssn || typeof ssn !== 'string') {
      return { isValid: false, error: 'Social Security Number is required' };
    }

    const cleanSSN = ssn.trim();
    
    // Remove all non-digit characters
    const digitsOnly = cleanSSN.replace(/\D/g, '');
    
    if (digitsOnly.length !== 9) {
      return { 
        isValid: false, 
        error: 'SSN must contain exactly 9 digits' 
      };
    }

    // Check for invalid SSN patterns
    const invalidPatterns = [
      '000000000', '111111111', '222222222', '333333333',
      '444444444', '555555555', '666666666', '777777777',
      '888888888', '999999999', '123456789'
    ];

    if (invalidPatterns.includes(digitsOnly)) {
      return { 
        isValid: false, 
        error: 'Please enter a valid Social Security Number' 
      };
    }

    // Check for invalid area numbers (first 3 digits)
    const areaNumber = digitsOnly.substring(0, 3);
    if (areaNumber === '000' || areaNumber === '666') {
      return { 
        isValid: false, 
        error: 'Please enter a valid Social Security Number' 
      };
    }

    if (parseInt(areaNumber) >= 900) {
      return { 
        isValid: false, 
        error: 'Please enter a valid Social Security Number' 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates address
   */
  static validateAddress(address) {
    if (!address || typeof address !== 'string') {
      return { isValid: false, error: 'Address is required' };
    }

    const cleanAddress = address.trim();
    
    if (cleanAddress.length === 0) {
      return { isValid: false, error: 'Address cannot be empty' };
    }

    if (cleanAddress.length < 10) {
      return { 
        isValid: false, 
        error: 'Please enter a complete address (street, city, state, ZIP)' 
      };
    }

    if (cleanAddress.length > 200) {
      return { 
        isValid: false, 
        error: 'Address cannot exceed 200 characters' 
      };
    }

    // Basic address validation - should contain numbers and letters
    const hasNumbers = /\d/.test(cleanAddress);
    const hasLetters = /[a-zA-Z]/.test(cleanAddress);
    
    if (!hasNumbers || !hasLetters) {
      return { 
        isValid: false, 
        error: 'Address must contain both street number and street name' 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates password strength
   */
  static validatePassword(password) {
    if (!password || typeof password !== 'string') {
      return { isValid: false, error: 'Password is required' };
    }

    if (password.length < 8) {
      return { 
        isValid: false, 
        error: 'Password must be at least 8 characters long' 
      };
    }

    if (password.length > 128) {
      return { 
        isValid: false, 
        error: 'Password cannot exceed 128 characters' 
      };
    }

    // Check for required character types
    const errors = [];
    
    if (!/[A-Z]/.test(password)) {
      errors.push('one uppercase letter');
    }
    
    if (!/[a-z]/.test(password)) {
      errors.push('one lowercase letter');
    }
    
    if (!/\d/.test(password)) {
      errors.push('one number');
    }
    
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('one special character');
    }

    if (errors.length > 0) {
      return { 
        isValid: false, 
        error: `Password must contain at least ${errors.join(', ')}` 
      };
    }

    // Check for common weak passwords
    const weakPasswords = [
      'password', '12345678', 'qwerty123', 'admin123',
      'letmein', 'welcome1', 'changeme', 'password1'
    ];

    if (weakPasswords.includes(password.toLowerCase())) {
      return { 
        isValid: false, 
        error: 'Please choose a stronger password' 
      };
    }

    return { isValid: true, error: null };
  }

  /**
   * Validates password confirmation
   */
  static validatePasswordMatch(password, confirmPassword) {
    if (!confirmPassword) {
      return { isValid: false, error: 'Please confirm your password' };
    }

    if (password !== confirmPassword) {
      return { isValid: false, error: 'Passwords do not match' };
    }

    return { isValid: true, error: null };
  }

  // ── UTILITY METHODS ───────────────────────────────────────────────────────

  /**
   * Generates a human-readable validation summary
   */
  static generateValidationSummary(errors, warnings) {
    const errorCount = Object.keys(errors).length;
    const warningCount = Object.keys(warnings).length;

    if (errorCount === 0 && warningCount === 0) {
      return 'All fields are valid';
    }

    let summary = '';
    
    if (errorCount > 0) {
      summary += `Please fix ${errorCount} error${errorCount > 1 ? 's' : ''}`;
    }
    
    if (warningCount > 0) {
      if (summary) summary += '. ';
      summary += `${warningCount} warning${warningCount > 1 ? 's' : ''}`;
    }

    return summary;
  }

  /**
   * Formats date for display
   */
  static formatDateForDisplay(date) {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
  }

  /**
   * Checks if a year is a leap year
   */
  static isLeapYear(year) {
    return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  }

  /**
   * Gets the maximum day for a given month and year
   */
  static getMaxDay(month, year) {
    const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    
    if (month === 2 && this.isLeapYear(year)) {
      return 29;
    }
    
    return daysInMonth[month - 1];
  }
}

export default AccountValidationService;
