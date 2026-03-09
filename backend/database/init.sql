-- Database initialization script for Docker
-- This script runs when the PostgreSQL container starts

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create custom types
CREATE TYPE IF NOT EXISTS account_status AS ENUM ('active', 'frozen', 'closed');
CREATE TYPE IF NOT EXISTS transaction_status AS ENUM ('pending', 'completed', 'failed', 'cancelled');
CREATE TYPE IF NOT EXISTS transaction_type AS ENUM ('deposit', 'withdrawal', 'transfer', 'payment', 'fee');
CREATE TYPE IF NOT EXISTS card_status AS ENUM ('active', 'frozen', 'expired', 'cancelled');
CREATE TYPE IF NOT EXISTS card_type AS ENUM ('debit', 'credit');
CREATE TYPE IF NOT EXISTS loan_status AS ENUM ('pending', 'approved', 'active', 'paid_off', 'defaulted');
CREATE TYPE IF NOT EXISTS investment_type AS ENUM ('stock', 'bond', 'mutual_fund', 'etf');
CREATE TYPE IF NOT EXISTS notification_type AS ENUM ('transaction', 'account', 'security', 'marketing');
CREATE TYPE IF NOT EXISTS kyc_status AS ENUM ('pending', 'verified', 'rejected');

-- Create indexes for common queries
-- These will be created after tables are created in the main schema
-- The main schema is loaded via the migration system
