-- User Roles Migration
-- Create user roles table and add role_id to users table

-- Create user_roles table
CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    permissions JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add role_id column to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES user_roles(id) ON DELETE SET NULL;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_user_roles_name ON user_roles(name);
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);

-- Create trigger for updated_at on user_roles
CREATE TRIGGER update_user_roles_updated_at BEFORE UPDATE ON user_roles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default roles
INSERT INTO user_roles (name, display_name, description, permissions) VALUES
('customer', 'Customer', 'Regular banking customer with standard access', '["view_accounts", "view_transactions", "transfer_funds", "pay_bills", "manage_cards"]'),
('admin', 'Administrator', 'System administrator with full access', '["view_accounts", "view_transactions", "transfer_funds", "pay_bills", "manage_cards", "manage_users", "manage_accounts", "view_audit_logs", "system_settings"]'),
('manager', 'Branch Manager', 'Branch manager with elevated access', '["view_accounts", "view_transactions", "transfer_funds", "pay_bills", "manage_cards", "manage_users", "manage_accounts", "view_audit_logs"]'),
('teller', 'Bank Teller', 'Bank teller with limited administrative access', '["view_accounts", "view_transactions", "transfer_funds", "pay_bills", "manage_cards", "manage_accounts"]'),
('auditor', 'Auditor', 'Auditor with read-only access to all data', '["view_accounts", "view_transactions", "view_audit_logs", "view_reports"]')
ON CONFLICT (name) DO NOTHING;
