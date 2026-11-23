-- table 1: profiles 
-- add
INSERT INTO profiles(user_id, display_name, email, password_hash, birthyear, gender, school, account_status, premium_status, access) 
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
-- UPDATE
UPDATE profiles SET display_name = ?, email = ?, password_hash = ?, birthyear = ?, gender = ?, school = ?, account_status = ?, premium_status = ?, access = ?
WHERE user_id = ?;
-- view specific id 
SELECT display_name, account_status, premium_status, access FROM profiles WHERE user_id = ?; -- displayname added to easily distinguish
-- filter
SELECT user_id, display_name FROM profiles 
WHERE account_status = ?;
SELECT user_id, display_name FROM profiles 
WHERE premium_status = ?;
SELECT user_id, display_name FROM profiles 
WHERE access = ?;

-- delete 
DELETE FROM profiles
WHERE user_id = ?;
-- ----------------------------------------------------
-- ----------------------------------------------------
-- table 2: interests 
-- add
INSERT INTO interests (user_id, sexual_orientation, preferred_school, sport, hobby, family_preferences, relationship_goals, date_updated)
VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE());
-- update
UPDATE interests SET sexual_orientation = ?, preferred_school = ?, sport = ?, hobby = ?, family_preferences = ?, relationship_goals = ?, date_updated = CURDATE()
WHERE user_id = ?;
-- view
SELECT preferred_school, sexual_orientation, relationship_goals FROM interests
WHERE user_id = ?;

-- filter
SELECT i.user_id, p.display_name FROM interests i
JOIN profiles p ON i.user_id = p.user_id
WHERE i.preferred_school = ?;

SELECT i.user_id, p.display_name FROM interests i
JOIN profiles p ON i.user_id = p.user_id
WHERE i.sexual_orientation = ?;

SELECT i.user_id, p.display_name FROM interests i
JOIN profiles p ON i.user_id = p.user_id
WHERE i.relationship_goals = ?;

-- delete
DELETE FROM interests
WHERE user_id = ?;

-- ----------------------------------------------------
-- ----------------------------------------------------
-- user compatibility report 
SELECT p.user_id, p.display_name,
(
    CASE 
        WHEN i.sexual_orientation = t.sexual_orientation 
        THEN 5 ELSE 0
    END +
    CASE 
        WHEN i.preferred_school = t.preferred_school 
        THEN 4 ELSE 0
    END +
    CASE 
        WHEN i.relationship_goals = t.relationship_goals 
        THEN 4 ELSE 0
    END +
    CASE 
        WHEN i.sport = t.sport 
        THEN 2 ELSE 0
    END +
    CASE 
        WHEN i.hobby = t.hobby 
        THEN 2 ELSE 0
    END +
    CASE 
        WHEN i.family_preferences = t.family_preferences 
        THEN 3 ELSE 0
    END 
) AS compatibility_score
FROM profiles p JOIN interests i ON p.user_id = i.user_id
JOIN interests t ON t.user_id = ?
WHERE p.account_status = 'Active'
    AND p.user_id <> ?
    AND YEAR(i.date_updated) = ?
ORDER BY compatibility_score DESC;
-- ----------------------------------------------------
-- ----------------------------------------------------
-- table 3: finances 
-- add
INSERT INTO finances(user_id, payment_id, amount, payment_status, payment_method, date_paid, purpose) 
VALUES (?, ?, ?, ?, ?, ?, ?);
-- update
UPDATE finances SET user_id = ?, amount = ?, payment_status = ?, payment_method = ?, date_paid = ?, purpose = ?
WHERE payment_id = ?;
-- view
    -- payment ticket_status t = paid, f = unpaid; purpose t = subscription, f = regular
SELECT date_paid, payment_status, payment_method, purpose FROM finances 
WHERE payment_id = ?;
-- filter
SELECT f.user_id, p.display_name FROM finances f
JOIN profiles p ON f.user_id = p.user_id
ORDER BY date_paid DESC; -- most recent

SELECT f.user_id, p.display_name FROM finances f
JOIN profiles p ON f.user_id = p.user_id
ORDER BY date_paid; -- oldest

SELECT f.user_id, p.display_name FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE payment_status = ?;

SELECT f.user_id, p.display_name FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE payment_method = ?;

SELECT f.user_id, p.display_name FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE purpose = ?;
-- delete 
DELETE FROM finances
WHERE payment_id = ?;
-- ----------------------------------------------------
-- ----------------------------------------------------
-- Monthly Premium Subscriptions Report
SELECT p.user_id, p.display_name, f.payment_id, f.amount, f.payment_method FROM finances f -- displayname added to easily distinguish
JOIN profiles p ON f.user_id = p.user_id
WHERE f.payment_status = TRUE 
AND f.purpose = TRUE
AND MONTH(f.date_paid) = ?
AND YEAR(f.date_paid) = ?;

SELECT COUNT(payment_id) AS successful_transactions, COALESCE(SUM(amount), 0) AS total_payment_amount FROM finances -- coalesce to be safe in case all amounts are null
WHERE payment_status = TRUE
AND purpose = TRUE
AND MONTH(date_paid) = ?
AND YEAR(date_paid) = ?;
-- ----------------------------------------------------
-- ----------------------------------------------------
-- table 4: tickets 
-- add
INSERT INTO tickets(ticket_id, reporter_id, reported_id, category, reason, ticket_status, date_issued, date_resolved, action_taken) 
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?); 
-- update
UPDATE tickets SET reporter_id = ?, reported_id = ?, category = ?, reason = ?, ticket_status = ?, date_issued = ?, date_resolved = ?, action_taken = ?
WHERE ticket_id = ?;
-- view
SELECT ticket_status, category, action_taken FROM tickets 
WHERE ticket_id = ?;
-- filter
    -- no need reporter since theyre not the one being inspected
SELECT t.reported_id, p.display_name FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE ticket_status = ?;

SELECT t.reported_id, p.display_name FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE category = ?;

SELECT t.reported_id, p.display_name FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE action_taken = ?;

-- delete 
DELETE FROM tickets
WHERE ticket_id = ?;

-- ----------------------------------------------------
-- ----------------------------------------------------
-- Profile Incident Report

SELECT p.display_name, t.ticket_id, t.reason, t.action_taken FROM tickets t 
JOIN profiles p ON t.reported_id = p.user_id 
WHERE t.ticket_status = 'Resolved' 
AND t.reported_id = ? 
AND DAY(t.date_resolved) = ?
AND MONTH(t.date_resolved) = ?
AND YEAR(t.date_resolved) = ?
ORDER BY t.category;
