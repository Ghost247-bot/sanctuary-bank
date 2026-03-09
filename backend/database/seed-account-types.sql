-- Seed Account Types
INSERT INTO account_types (name, code, description, interest_rate, minimum_balance, monthly_fee) VALUES
('Checking Account', 'CHECKING', 'Standard checking account for everyday transactions', 0.0001, 0.00, 0.00),
('Savings Account', 'SAVINGS', 'High-yield savings account', 0.0425, 100.00, 0.00),
('Business Checking', 'BUSINESS_CHECKING', 'Business checking account with advanced features', 0.0005, 0.00, 15.00),
('Money Market', 'MONEY_MARKET', 'Money market account with competitive rates', 0.0475, 2500.00, 0.00),
('Student Checking', 'STUDENT_CHECKING', 'Free checking account for students', 0.0000, 0.00, 0.00),
('Premium Checking', 'PREMIUM_CHECKING', 'Premium checking with rewards and benefits', 0.0010, 5000.00, 25.00)
ON CONFLICT (code) DO NOTHING;
