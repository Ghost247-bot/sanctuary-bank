-- Migration: Add Account Approval Workflow and Standardize Roles
-- Date: 2026-03-08
-- Description: Implements pending account approval, initial balance approval, and standardizes roles to admin/user only

-- ============================================================================
-- PHASE 1: STANDARDIZE ROLES TO ONLY admin AND user
-- ============================================================================

-- First, ensure only admin and user roles exist
DELETE FROM user_roles WHERE name NOT IN ('admin', 'user');

-- Update any existing roles to ensure correct naming
UPDATE user_roles SET 
  name = 'admin',
  display_name = 'Administrator',
  description = 'Full system administrator with all permissions',
  permissions = '{"all": true}'::jsonb
WHERE name = 'admin';

UPDATE user_roles SET 
  name = 'user',
  display_name = 'User',
  description = 'Standard banking user',
  permissions = '{"banking": true, "profile": true}'::jsonb
WHERE name = 'user';

-- Insert roles if they don't exist
INSERT INTO user_roles (name, display_name, description, permissions, is_active)
SELECT 'admin', 'Administrator', 'Full system administrator with all permissions', '{"all": true}'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM user_roles WHERE name = 'admin');

INSERT INTO user_roles (name, display_name, description, permissions, is_active)
SELECT 'user', 'User', 'Standard banking user', '{"banking": true, "profile": true}'::jsonb, true
WHERE NOT EXISTS (SELECT 1 FROM user_roles WHERE name = 'user');

-- Migrate users with other roles to 'user' role (except admins)
UPDATE users SET role_id = (SELECT id FROM user_roles WHERE name = 'user')
WHERE role_id IN (SELECT id FROM user_roles WHERE name NOT IN ('admin', 'user'))
   OR role_id IS NULL;

-- ============================================================================
-- PHASE 2: ADD ACCOUNT APPROVAL FIELDS
-- ============================================================================

-- Add approval_status field to accounts (processing, approved, rejected)
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) DEFAULT 'processing';

-- Add requested_initial_balance to store the amount requested before approval
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS requested_initial_balance DECIMAL(15,2) DEFAULT 0;

-- Add approved_by to track which admin approved the account
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- Add approval timestamps
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP;
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMP;

-- Add approval notes for admin feedback
ALTER TABLE accounts ADD COLUMN IF NOT EXISTS approval_notes TEXT;

-- ============================================================================
-- PHASE 3: UPDATE EXISTING ACCOUNTS TO APPROVED STATUS
-- ============================================================================

-- Mark all existing active accounts as approved (they were created before this workflow)
UPDATE accounts 
SET approval_status = 'approved',
    approved_at = created_at,
    requested_initial_balance = balance
WHERE approval_status IS NULL OR approval_status = 'processing';

-- ============================================================================
-- PHASE 4: ADD INDEXES FOR PERFORMANCE
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_accounts_approval_status ON accounts(approval_status);
CREATE INDEX IF NOT EXISTS idx_accounts_user_approval ON accounts(user_id, approval_status);
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);

-- ============================================================================
-- PHASE 5: ADD ADMIN ACTIVITY LOG TABLE IF NOT EXISTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    description TEXT,
    metadata JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_admin ON admin_activity_logs(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_action ON admin_activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_entity ON admin_activity_logs(entity_type, entity_id);

-- ============================================================================
-- PHASE 6: ADD CONSTRAINT TO ENSURE ROLE INTEGRITY
-- ============================================================================

-- Add check constraint to ensure approval_status is valid
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_approval_status;
ALTER TABLE accounts ADD CONSTRAINT chk_approval_status 
  CHECK (approval_status IN ('processing', 'approved', 'rejected'));

-- ============================================================================
-- VERIFICATION QUERIES (for manual testing)
-- ============================================================================

-- SELECT name FROM user_roles; -- Should only show 'admin' and 'user'
-- SELECT approval_status, COUNT(*) FROM accounts GROUP BY approval_status;
-- SELECT u.email, ur.name as role FROM users u JOIN user_roles ur ON u.role_id = ur.id;
