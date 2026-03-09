-- ── AUTHENTICATION AND AUTHORIZATION DATABASE SCHEMA ───────────────────────

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── USERS TABLE ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(100) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    date_of_birth DATE,
    role VARCHAR(50) NOT NULL DEFAULT 'customer',
    status VARCHAR(20) NOT NULL DEFAULT 'pending_verification',
    email_verified BOOLEAN DEFAULT FALSE,
    phone_verified BOOLEAN DEFAULT FALSE,
    two_factor_enabled BOOLEAN DEFAULT FALSE,
    two_factor_secret VARCHAR(255),
    profile_image_url VARCHAR(500),
    last_login_at TIMESTAMP WITH TIME ZONE,
    login_count INTEGER DEFAULT 0,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP WITH TIME ZONE,
    password_changed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id),
    updated_by UUID REFERENCES users(id)
);

-- ── ROLES TABLE ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    is_system_role BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── PERMISSIONS TABLE ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    resource VARCHAR(50),
    action VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── ROLE_PERMISSIONS TABLE ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS role_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(role_id, permission_id)
);

-- ── USER_SESSIONS TABLE ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token VARCHAR(500) UNIQUE NOT NULL,
    access_token_hash VARCHAR(500),
    device_info JSONB,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── PASSWORD_RESET_TOKENS TABLE ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── EMAIL_VERIFICATION_TOKENS TABLE ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    verified_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── LOGIN_ATTEMPTS TABLE ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS login_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    failure_reason VARCHAR(255),
    attempted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── AUDIT_LOGS TABLE ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100),
    resource_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── USER_PREFERENCES TABLE ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    theme VARCHAR(20) DEFAULT 'light',
    language VARCHAR(10) DEFAULT 'en',
    timezone VARCHAR(50) DEFAULT 'UTC',
    email_notifications BOOLEAN DEFAULT TRUE,
    sms_notifications BOOLEAN DEFAULT FALSE,
    push_notifications BOOLEAN DEFAULT TRUE,
    two_factor_method VARCHAR(20) DEFAULT 'app',
    preferences JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ── SECURITY_QUESTIONS TABLE ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS security_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── USER_SECURITY_ANSWERS TABLE ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_security_answers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES security_questions(id),
    answer_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, question_id)
);

-- ── API_KEYS TABLE ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    key_hash VARCHAR(500) UNIQUE NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    permissions JSONB,
    rate_limit_per_hour INTEGER DEFAULT 1000,
    is_active BOOLEAN DEFAULT TRUE,
    expires_at TIMESTAMP WITH TIME ZONE,
    last_used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES users(id)
);

-- ── INSERT DEFAULT ROLES ─────────────────────────────────────────────────────
INSERT INTO roles (name, display_name, description, is_system_role) VALUES
('super_admin', 'Super Administrator', 'Full system access with all permissions', TRUE),
('admin', 'Administrator', 'Administrative access to most system features', TRUE),
('manager', 'Manager', 'Management access to team and operational features', TRUE),
('employee', 'Employee', 'Employee access to customer service and basic operations', TRUE),
('customer', 'Customer', 'Customer access to personal banking features', TRUE),
('viewer', 'Viewer', 'Read-only access to designated resources', TRUE)
ON CONFLICT (name) DO NOTHING;

-- ── INSERT DEFAULT PERMISSIONS ───────────────────────────────────────────────
INSERT INTO permissions (name, display_name, description, resource, action) VALUES
-- User Management
('user:create', 'Create Users', 'Create new user accounts', 'user', 'create'),
('user:read', 'Read Users', 'View user information', 'user', 'read'),
('user:update', 'Update Users', 'Update user information', 'user', 'update'),
('user:delete', 'Delete Users', 'Delete user accounts', 'user', 'delete'),
('user:list', 'List Users', 'List and search users', 'user', 'list'),

-- Account Management
('account:create', 'Create Accounts', 'Create new bank accounts', 'account', 'create'),
('account:read', 'Read Accounts', 'View account information', 'account', 'read'),
('account:update', 'Update Accounts', 'Update account information', 'account', 'update'),
('account:delete', 'Delete Accounts', 'Close/delete accounts', 'account', 'delete'),
('account:list', 'List Accounts', 'List and search accounts', 'account', 'list'),
('account:suspend', 'Suspend Accounts', 'Suspend or freeze accounts', 'account', 'suspend'),

-- Transaction Management
('transaction:create', 'Create Transactions', 'Create new transactions', 'transaction', 'create'),
('transaction:read', 'Read Transactions', 'View transaction details', 'transaction', 'read'),
('transaction:update', 'Update Transactions', 'Update transaction information', 'transaction', 'update'),
('transaction:delete', 'Delete Transactions', 'Delete/cancel transactions', 'transaction', 'delete'),
('transaction:list', 'List Transactions', 'List and search transactions', 'transaction', 'list'),
('transaction:approve', 'Approve Transactions', 'Approve pending transactions', 'transaction', 'approve'),
('transaction:reverse', 'Reverse Transactions', 'Reverse/cancel transactions', 'transaction', 'reverse'),

-- Loan Management
('loan:create', 'Create Loans', 'Create new loan applications', 'loan', 'create'),
('loan:read', 'Read Loans', 'View loan information', 'loan', 'read'),
('loan:update', 'Update Loans', 'Update loan information', 'loan', 'update'),
('loan:delete', 'Delete Loans', 'Delete loan records', 'loan', 'delete'),
('loan:list', 'List Loans', 'List and search loans', 'loan', 'list'),
('loan:approve', 'Approve Loans', 'Approve loan applications', 'loan', 'approve'),
('loan:reject', 'Reject Loans', 'Reject loan applications', 'loan', 'reject'),

-- System Administration
('system:config', 'System Configuration', 'Modify system configuration', 'system', 'config'),
('system:logs', 'View System Logs', 'Access system logs and monitoring', 'system', 'logs'),
('system:backup', 'System Backup', 'Perform system backups', 'system', 'backup'),
('system:monitor', 'System Monitoring', 'Access system monitoring tools', 'system', 'monitor'),

-- Reporting
('report:generate', 'Generate Reports', 'Generate system reports', 'report', 'generate'),
('report:view', 'View Reports', 'View existing reports', 'report', 'view'),
('report:export', 'Export Reports', 'Export reports in various formats', 'report', 'export'),

-- Customer Service
('support:ticket', 'Support Tickets', 'Manage customer support tickets', 'support', 'ticket'),
('support:chat', 'Support Chat', 'Access customer chat support', 'support', 'chat'),
('support:escalate', 'Escalate Issues', 'Escalate support issues', 'support', 'escalate'),

-- Audit & Compliance
('audit:view', 'View Audit Logs', 'Access audit logs', 'audit', 'view'),
('audit:export', 'Export Audit Logs', 'Export audit logs', 'audit', 'export'),
('compliance:review', 'Compliance Review', 'Perform compliance reviews', 'compliance', 'review')
ON CONFLICT (name) DO NOTHING;

-- ── ASSIGN PERMISSIONS TO ROLES ───────────────────────────────────────────────
-- Super Admin gets all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id 
FROM roles r, permissions p 
WHERE r.name = 'super_admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Admin permissions (excluding system config)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id 
FROM roles r, permissions p 
WHERE r.name = 'admin' 
AND p.name NOT IN ('system:config')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id 
FROM roles r, permissions p 
WHERE r.name = 'manager' 
AND p.name IN (
    'user:read', 'user:update', 'user:list',
    'account:read', 'account:update', 'account:list',
    'transaction:read', 'transaction:update', 'transaction:list', 'transaction:approve',
    'loan:read', 'loan:update', 'loan:list', 'loan:approve',
    'report:generate', 'report:view', 'report:export',
    'support:ticket', 'support:chat', 'support:escalate',
    'audit:view'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Employee permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id 
FROM roles r, permissions p 
WHERE r.name = 'employee' 
AND p.name IN (
    'account:read', 'account:update',
    'transaction:create', 'transaction:read', 'transaction:list',
    'loan:read', 'loan:list',
    'support:ticket', 'support:chat',
    'report:view'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Customer permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id 
FROM roles r, permissions p 
WHERE r.name = 'customer' 
AND p.name IN (
    'account:read', 'account:update',
    'transaction:create', 'transaction:read', 'transaction:list',
    'loan:read', 'loan:list',
    'support:ticket'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Viewer permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id 
FROM roles r, permissions p 
WHERE r.name = 'viewer' 
AND p.name IN (
    'account:read', 'transaction:read', 'loan:read', 'report:view'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ── INSERT DEFAULT SECURITY QUESTIONS ───────────────────────────────────────
INSERT INTO security_questions (question) VALUES
('What was the name of your first pet?'),
('What elementary school did you attend?'),
('What is your mother''s maiden name?'),
('In what city were you born?'),
('What is your favorite movie?'),
('What is your father''s middle name?'),
('What street did you grow up on?'),
('What is the name of your best childhood friend?')
ON CONFLICT DO NOTHING;

-- ── CREATE INDEXES ─────────────────────────────────────────────────────────
-- Users table indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);

-- Sessions table indexes
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_refresh_token ON user_sessions(refresh_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active);

-- Audit logs indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource_type, resource_id);

-- Login attempts indexes
CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON login_attempts(email);
CREATE INDEX IF NOT EXISTS idx_login_attempts_attempted_at ON login_attempts(attempted_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip_address ON login_attempts(ip_address);

-- Tokens indexes
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens(token);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);

CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user_id ON email_verification_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_token ON email_verification_tokens(token);
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_expires_at ON email_verification_tokens(expires_at);

-- ── CREATE TRIGGERS ─────────────────────────────────────────────────────────
-- Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_preferences_updated_at BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ── CREATE VIEWS ─────────────────────────────────────────────────────────────
-- User permissions view
CREATE OR REPLACE VIEW user_permissions AS
SELECT 
    u.id as user_id,
    u.email,
    u.role,
    p.name as permission_name,
    p.display_name as permission_display_name,
    p.description as permission_description
FROM users u
JOIN roles r ON u.role = r.name
JOIN role_permissions rp ON r.id = rp.role_id
JOIN permissions p ON rp.permission_id = p.id
WHERE u.status = 'active';

-- Active sessions view
CREATE OR REPLACE VIEW active_sessions AS
SELECT 
    s.id,
    s.user_id,
    u.email,
    u.role,
    s.device_info,
    s.ip_address,
    s.user_agent,
    s.created_at,
    s.last_accessed_at,
    s.expires_at
FROM user_sessions s
JOIN users u ON s.user_id = u.id
WHERE s.is_active = TRUE 
AND s.expires_at > NOW();

-- ── CREATE FUNCTIONS ───────────────────────────────────────────────────────
-- Function to check user permissions
CREATE OR REPLACE FUNCTION user_has_permission(
    user_uuid UUID,
    permission_name TEXT
) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM user_permissions 
        WHERE user_id = user_uuid 
        AND permission_name = user_has_permission.permission_name
    );
END;
$$ LANGUAGE plpgsql;

-- Function to get user role hierarchy level
CREATE OR REPLACE FUNCTION get_role_hierarchy_level(role_name TEXT) RETURNS INTEGER AS $$
BEGIN
    CASE role_name
        WHEN 'super_admin' THEN RETURN 6;
        WHEN 'admin' THEN RETURN 5;
        WHEN 'manager' THEN RETURN 4;
        WHEN 'employee' THEN RETURN 3;
        WHEN 'customer' THEN RETURN 2;
        WHEN 'viewer' THEN RETURN 1;
        ELSE RETURN 0;
    END CASE;
END;
$$ LANGUAGE plpgsql;

-- Function to check if user can assign role
CREATE OR REPLACE FUNCTION can_assign_role(
    assigner_role TEXT,
    target_role TEXT
) RETURNS BOOLEAN AS $$
BEGIN
    RETURN get_role_hierarchy_level(assigner_role) > get_role_hierarchy_level(target_role);
END;
$$ LANGUAGE plpgsql;

-- ── ROW LEVEL SECURITY POLICIES ─────────────────────────────────────────────
-- Enable RLS on sensitive tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- Users can only see their own record (unless they have user:read permission)
CREATE POLICY users_own_data ON users
    FOR ALL
    TO authenticated_role
    USING (id = current_setting('app.current_user_id', true)::UUID)
    WITH CHECK (id = current_setting('app.current_user_id', true)::UUID);

-- Users can only see their own sessions
CREATE POLICY user_sessions_own_data ON user_sessions
    FOR ALL
    TO authenticated_role
    USING (user_id = current_setting('app.current_user_id', true)::UUID)
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::UUID);

-- Users can only see their own preferences
CREATE POLICY user_preferences_own_data ON user_preferences
    FOR ALL
    TO authenticated_role
    USING (user_id = current_setting('app.current_user_id', true)::UUID)
    WITH CHECK (user_id = current_setting('app.current_user_id', true)::UUID);

-- ── COMMENTS ───────────────────────────────────────────────────────────────
COMMENT ON TABLE users IS 'Core user accounts table with authentication and role information';
COMMENT ON TABLE roles IS 'System roles with associated permissions';
COMMENT ON TABLE permissions IS 'Granular permissions for role-based access control';
COMMENT ON TABLE role_permissions IS 'Many-to-many relationship between roles and permissions';
COMMENT ON TABLE user_sessions IS 'Active user sessions for token management';
COMMENT ON TABLE audit_logs IS 'Audit trail for all system actions and changes';
