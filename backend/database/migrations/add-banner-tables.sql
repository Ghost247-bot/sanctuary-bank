-- Banner Management Tables for User Dashboard
-- Migration: Add dashboard banner system

-- Dashboard banners table
CREATE TABLE IF NOT EXISTS dashboard_banners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(200) NOT NULL,
    subtitle TEXT,
    description TEXT,
    image_url VARCHAR(500),
    cta_text VARCHAR(100),
    link_url VARCHAR(500),
    is_active BOOLEAN DEFAULT TRUE,
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    target_type VARCHAR(20) NOT NULL DEFAULT 'all_users', -- all_users, specific_users, role_based
    sort_order INTEGER DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Dashboard banner targets (for specific user or role targeting)
CREATE TABLE IF NOT EXISTS dashboard_banner_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    banner_id UUID NOT NULL REFERENCES dashboard_banners(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_banner_user UNIQUE (banner_id, user_id),
    CONSTRAINT unique_banner_role UNIQUE (banner_id, role)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_dashboard_banners_active ON dashboard_banners(is_active);
CREATE INDEX IF NOT EXISTS idx_dashboard_banners_dates ON dashboard_banners(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_dashboard_banners_target_type ON dashboard_banners(target_type);
CREATE INDEX IF NOT EXISTS idx_dashboard_banners_sort_order ON dashboard_banners(sort_order);
CREATE INDEX IF NOT EXISTS idx_dashboard_banner_targets_banner_id ON dashboard_banner_targets(banner_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_banner_targets_user_id ON dashboard_banner_targets(user_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_banner_targets_role ON dashboard_banner_targets(role);

-- Create trigger for updated_at
CREATE TRIGGER update_dashboard_banners_updated_at 
BEFORE UPDATE ON dashboard_banners 
FOR EACH ROW 
EXECUTE FUNCTION update_updated_at_column();
