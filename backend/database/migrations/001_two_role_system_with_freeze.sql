-- ══════════════════════════════════════════════════════════════════════════════
-- MIGRATION: Two-Role System with Account Freeze Capabilities
-- Description: Consolidates role system to admin/user only and adds freeze fields
-- Author: System
-- Date: 2026-03-08
-- ══════════════════════════════════════════════════════════════════════════════

-- ── STEP 1: Add new fields to users table ────────────────────────────────────

-- Add is_frozen field for account freeze
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_frozen BOOLEAN DEFAULT FALSE;

-- Add dashboard_frozen field for dashboard access freeze
ALTER TABLE users ADD COLUMN IF NOT EXISTS dashboard_frozen BOOLEAN DEFAULT FALSE;

-- Add frozen_at timestamp
ALTER TABLE users ADD COLUMN IF NOT EXISTS frozen_at TIMESTAMP WITH TIME ZONE;

-- Add frozen_by reference to admin who froze the account
ALTER TABLE users ADD COLUMN IF NOT EXISTS frozen_by UUID REFERENCES users(id);

-- Add frozen_reason for audit purposes
ALTER TABLE users ADD COLUMN IF NOT EXISTS frozen_reason TEXT;

-- Add last_login_at if not exists (for dashboard display)
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE;

-- Ensure role column exists with proper constraint
DO $$ 
BEGIN
    -- Check if role column exists, if not add it
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'users' AND column_name = 'role') THEN
        ALTER TABLE users ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'user';
    END IF;
END $$;

-- ── STEP 2: Create admin_activity_logs table ─────────────────────────────────

CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    description TEXT,
    metadata JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for admin_activity_logs
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_admin_user_id ON admin_activity_logs(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_action ON admin_activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_target_user_id ON admin_activity_logs(target_user_id);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at ON admin_activity_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_entity ON admin_activity_logs(entity_type, entity_id);

-- ── STEP 3: Update existing users to new role system ─────────────────────────

-- Map existing roles to new two-role system
UPDATE users 
SET role = CASE 
    WHEN role IN ('super_admin', 'admin', 'manager', 'employee') THEN 'admin'
    WHEN role IN ('customer', 'viewer') THEN 'user'
    ELSE 'user'
END
WHERE role NOT IN ('admin', 'user');

-- ── STEP 4: Add role constraint ──────────────────────────────────────────────

-- Drop existing role constraint if it exists
DO $$ 
BEGIN
    ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
EXCEPTION
    WHEN undefined_object THEN NULL;
END $$;

-- Add new role constraint for admin/user only
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'user'));

-- ── STEP 5: Create indexes for freeze fields ─────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_users_is_frozen ON users(is_frozen);
CREATE INDEX IF NOT EXISTS idx_users_dashboard_frozen ON users(dashboard_frozen);
CREATE INDEX IF NOT EXISTS idx_users_frozen_by ON users(frozen_by);
CREATE INDEX IF NOT EXISTS idx_users_last_login_at ON users(last_login_at);

-- ── STEP 6: Update roles table to reflect new system ─────────────────────────

-- Mark old roles as inactive
UPDATE roles 
SET is_system_role = FALSE 
WHERE name NOT IN ('admin', 'user');

-- Ensure admin and user roles exist
INSERT INTO roles (name, display_name, description, is_system_role) VALUES
('admin', 'Administrator', 'Full administrative access to manage users and system', TRUE),
('user', 'User', 'Standard user access to personal dashboard and features', TRUE)
ON CONFLICT (name) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    description = EXCLUDED.description,
    is_system_role = TRUE;

-- ── STEP 7: Create helper functions ──────────────────────────────────────────

-- Function to freeze user account
CREATE OR REPLACE FUNCTION freeze_user_account(
    p_user_id UUID,
    p_admin_id UUID,
    p_reason TEXT DEFAULT NULL,
    p_freeze_dashboard BOOLEAN DEFAULT FALSE
) RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
    v_user_email VARCHAR(255);
BEGIN
    -- Get user email for logging
    SELECT email INTO v_user_email FROM users WHERE id = p_user_id;
    
    IF v_user_email IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;
    
    -- Update user freeze status
    UPDATE users 
    SET 
        is_frozen = TRUE,
        dashboard_frozen = p_freeze_dashboard,
        frozen_at = NOW(),
        frozen_by = p_admin_id,
        frozen_reason = p_reason,
        updated_at = NOW()
    WHERE id = p_user_id;
    
    -- Log the action
    INSERT INTO admin_activity_logs (
        admin_user_id, 
        action, 
        entity_type, 
        entity_id, 
        target_user_id,
        description,
        metadata
    ) VALUES (
        p_admin_id,
        'ACCOUNT_FROZEN',
        'user',
        p_user_id,
        p_user_id,
        COALESCE(p_reason, 'Account frozen by administrator'),
        jsonb_build_object(
            'user_email', v_user_email,
            'dashboard_frozen', p_freeze_dashboard
        )
    );
    
    RETURN jsonb_build_object(
        'success', true, 
        'message', 'Account frozen successfully',
        'user_id', p_user_id
    );
END;
$$ LANGUAGE plpgsql;

-- Function to unfreeze user account
CREATE OR REPLACE FUNCTION unfreeze_user_account(
    p_user_id UUID,
    p_admin_id UUID
) RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
    v_user_email VARCHAR(255);
BEGIN
    -- Get user email for logging
    SELECT email INTO v_user_email FROM users WHERE id = p_user_id;
    
    IF v_user_email IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;
    
    -- Update user freeze status
    UPDATE users 
    SET 
        is_frozen = FALSE,
        dashboard_frozen = FALSE,
        frozen_at = NULL,
        frozen_by = NULL,
        frozen_reason = NULL,
        updated_at = NOW()
    WHERE id = p_user_id;
    
    -- Log the action
    INSERT INTO admin_activity_logs (
        admin_user_id, 
        action, 
        entity_type, 
        entity_id, 
        target_user_id,
        description,
        metadata
    ) VALUES (
        p_admin_id,
        'ACCOUNT_UNFROZEN',
        'user',
        p_user_id,
        p_user_id,
        'Account unfrozen by administrator',
        jsonb_build_object('user_email', v_user_email)
    );
    
    RETURN jsonb_build_object(
        'success', true, 
        'message', 'Account unfrozen successfully',
        'user_id', p_user_id
    );
END;
$$ LANGUAGE plpgsql;

-- Function to freeze dashboard access only
CREATE OR REPLACE FUNCTION freeze_user_dashboard(
    p_user_id UUID,
    p_admin_id UUID,
    p_reason TEXT DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
    v_user_email VARCHAR(255);
BEGIN
    SELECT email INTO v_user_email FROM users WHERE id = p_user_id;
    
    IF v_user_email IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;
    
    UPDATE users 
    SET 
        dashboard_frozen = TRUE,
        updated_at = NOW()
    WHERE id = p_user_id;
    
    INSERT INTO admin_activity_logs (
        admin_user_id, 
        action, 
        entity_type, 
        entity_id, 
        target_user_id,
        description,
        metadata
    ) VALUES (
        p_admin_id,
        'DASHBOARD_FROZEN',
        'user',
        p_user_id,
        p_user_id,
        COALESCE(p_reason, 'Dashboard access frozen by administrator'),
        jsonb_build_object('user_email', v_user_email)
    );
    
    RETURN jsonb_build_object('success', true, 'message', 'Dashboard frozen successfully');
END;
$$ LANGUAGE plpgsql;

-- Function to unfreeze dashboard access
CREATE OR REPLACE FUNCTION unfreeze_user_dashboard(
    p_user_id UUID,
    p_admin_id UUID
) RETURNS JSONB AS $$
DECLARE
    v_user_email VARCHAR(255);
BEGIN
    SELECT email INTO v_user_email FROM users WHERE id = p_user_id;
    
    IF v_user_email IS NULL THEN
        RETURN jsonb_build_object('success', false, 'message', 'User not found');
    END IF;
    
    UPDATE users 
    SET 
        dashboard_frozen = FALSE,
        updated_at = NOW()
    WHERE id = p_user_id;
    
    INSERT INTO admin_activity_logs (
        admin_user_id, 
        action, 
        entity_type, 
        entity_id, 
        target_user_id,
        description
    ) VALUES (
        p_admin_id,
        'DASHBOARD_UNFROZEN',
        'user',
        p_user_id,
        p_user_id,
        'Dashboard access unfrozen by administrator'
    );
    
    RETURN jsonb_build_object('success', true, 'message', 'Dashboard unfrozen successfully');
END;
$$ LANGUAGE plpgsql;

-- ── STEP 8: Create view for user dashboard summary ───────────────────────────

CREATE OR REPLACE VIEW user_dashboard_summary AS
SELECT 
    u.id,
    u.email,
    u.first_name,
    u.last_name,
    u.role,
    u.is_frozen,
    u.dashboard_frozen,
    u.last_login_at,
    u.created_at,
    u.profile_image_url,
    CASE 
        WHEN u.is_frozen THEN 'frozen'
        WHEN u.dashboard_frozen THEN 'dashboard_restricted'
        WHEN u.is_active THEN 'active'
        ELSE 'inactive'
    END as account_status
FROM users u
WHERE u.role = 'user';

-- ── STEP 9: Create view for admin dashboard summary ──────────────────────────

CREATE OR REPLACE VIEW admin_dashboard_summary AS
SELECT 
    u.id,
    u.email,
    u.first_name,
    u.last_name,
    u.role,
    u.last_login_at,
    u.created_at,
    u.profile_image_url,
    (SELECT COUNT(*) FROM users WHERE role = 'user') as total_users,
    (SELECT COUNT(*) FROM users WHERE role = 'user' AND is_frozen = TRUE) as frozen_users,
    (SELECT COUNT(*) FROM users WHERE role = 'user' AND dashboard_frozen = TRUE) as dashboard_frozen_users,
    (SELECT COUNT(*) FROM admin_activity_logs WHERE admin_user_id = u.id AND created_at > NOW() - INTERVAL '24 hours') as actions_today
FROM users u
WHERE u.role = 'admin';

-- ── STEP 10: Add comments for documentation ──────────────────────────────────

COMMENT ON COLUMN users.is_frozen IS 'Account freeze status - prevents login when TRUE';
COMMENT ON COLUMN users.dashboard_frozen IS 'Dashboard access freeze - allows login but blocks dashboard features';
COMMENT ON COLUMN users.frozen_at IS 'Timestamp when account was frozen';
COMMENT ON COLUMN users.frozen_by IS 'Admin user ID who froze the account';
COMMENT ON COLUMN users.frozen_reason IS 'Reason provided for freezing the account';
COMMENT ON TABLE admin_activity_logs IS 'Audit log for all administrative actions';

-- ══════════════════════════════════════════════════════════════════════════════
-- END OF MIGRATION
-- ══════════════════════════════════════════════════════════════════════════════
