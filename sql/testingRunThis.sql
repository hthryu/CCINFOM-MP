-- PROFILES

INSERT INTO profiles(user_id, display_name, email, password_hash, birthyear, gender, school, account_status, premium_status, access)
VALUES (10000011, 'mika', 'mika@gmail.com', 'testhash', 2002, 'Female', 'ADMU', 'Active', TRUE, TRUE);

UPDATE profiles
SET display_name = 'erik_updated', email = 'erik_updated@gmail.com', password_hash = 'newhash', birthyear = 2001, gender = 'Male', school = 'DLSU', account_status = 'Active', premium_status = TRUE, access = TRUE
WHERE user_id = 10000001;

SELECT display_name, account_status, premium_status, access
FROM profiles
WHERE user_id = 10000002;

SELECT user_id, display_name
FROM profiles
WHERE account_status = 'Active';

SELECT user_id, display_name
FROM profiles
WHERE premium_status = TRUE;

SELECT user_id, display_name
FROM profiles
WHERE access = TRUE;


-- INTERESTS

INSERT INTO interests(user_id, sexual_orientation, preferred_school, sport, hobby, family_preferences, relationship_goals, date_updated)
VALUES (10000011, 'Straight', 'ADMU', 'Basketball', 'Gaming', 'Want Children', 'Long-term', CURDATE());

UPDATE interests
SET sexual_orientation = 'Bisexual', preferred_school = 'DLSU', sport = 'Tennis', hobby = 'Reading', family_preferences = 'Undecided', relationship_goals = 'Any', date_updated = CURDATE()
WHERE user_id = 10000011;

SELECT preferred_school, sexual_orientation, relationship_goals
FROM interests
WHERE user_id = 10000002;

SELECT i.user_id, p.display_name
FROM interests i
JOIN profiles p ON i.user_id = p.user_id
WHERE i.preferred_school = 'ADMU';

SELECT i.user_id, p.display_name
FROM interests i
JOIN profiles p ON i.user_id = p.user_id
WHERE i.sexual_orientation = 'Straight';

SELECT i.user_id, p.display_name
FROM interests i
JOIN profiles p ON i.user_id = p.user_id
WHERE i.relationship_goals = 'Long-term';

DELETE FROM interests
WHERE user_id = 10000011;


-- USER COMPATIBILITY REPORT

SELECT p.user_id, p.display_name,
(
    CASE WHEN i.sexual_orientation = t.sexual_orientation THEN 5 ELSE 0 END +
    CASE WHEN i.preferred_school = t.preferred_school THEN 4 ELSE 0 END +
    CASE WHEN i.relationship_goals = t.relationship_goals THEN 4 ELSE 0 END +
    CASE WHEN i.sport = t.sport THEN 2 ELSE 0 END +
    CASE WHEN i.hobby = t.hobby THEN 2 ELSE 0 END +
    CASE WHEN i.family_preferences = t.family_preferences THEN 3 ELSE 0 END
) AS compatibility_score
FROM profiles p
JOIN interests i ON p.user_id = i.user_id
JOIN interests t ON t.user_id = 10000002
WHERE p.account_status = 'Active'
AND p.user_id <> 10000002
AND YEAR(i.date_updated) = 2026
ORDER BY compatibility_score DESC;


-- FINANCES

INSERT INTO finances(user_id, payment_id, amount, payment_status, payment_method, date_paid, purpose)
VALUES (10000011, 11, 299.00, TRUE, 'Credit Card', '2026-11-20 12:00:00', TRUE);

UPDATE finances
SET user_id = 10000001, amount = 499.00, payment_status = TRUE, payment_method = 'E-Wallet', date_paid = '2026-11-20 12:00:00', purpose = TRUE
WHERE payment_id = 1;

SELECT date_paid, payment_status, payment_method, purpose
FROM finances
WHERE payment_id = 1;

SELECT f.user_id, p.display_name
FROM finances f
JOIN profiles p ON f.user_id = p.user_id
ORDER BY date_paid DESC;

SELECT f.user_id, p.display_name
FROM finances f
JOIN profiles p ON f.user_id = p.user_id
ORDER BY date_paid;

SELECT f.user_id, p.display_name
FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE payment_status = TRUE;

SELECT f.user_id, p.display_name
FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE payment_method = 'Credit Card';

SELECT f.user_id, p.display_name
FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE purpose = TRUE;

DELETE FROM finances
WHERE payment_id = 11;


-- MONTHLY PREMIUM SUBSCRIPTIONS REPORT

SELECT p.user_id, p.display_name, f.payment_id, f.amount, f.payment_method
FROM finances f
JOIN profiles p ON f.user_id = p.user_id
WHERE f.payment_status = TRUE
AND f.purpose = TRUE
AND MONTH(f.date_paid) = 11
AND YEAR(f.date_paid) = 2026;

SELECT COUNT(payment_id) AS successful_transactions,
       COALESCE(SUM(amount), 0) AS total_payment_amount
FROM finances
WHERE payment_status = TRUE
AND purpose = TRUE
AND MONTH(date_paid) = 11
AND YEAR(date_paid) = 2026;


-- TICKETS

INSERT INTO tickets(ticket_id, reporter_id, reported_id, category, reason, ticket_status, date_issued, date_resolved, action_taken)
VALUES (11, 10000001, 10000004, 'Other', 'Test report', 'Open', '2026-11-21 10:00:00', NULL, NULL);

UPDATE tickets
SET reporter_id = 10000002, reported_id = 10000004, category = 'Abuse/Harrasment', reason = 'Updated test reason', ticket_status = 'Resolved', date_issued = '2026-11-01 10:00:00', date_resolved = '2026-11-02 11:00:00', action_taken = 'Warning issued'
WHERE ticket_id = 1;

SELECT ticket_status, category, action_taken
FROM tickets
WHERE ticket_id = 1;

SELECT t.reported_id, p.display_name
FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE ticket_status = 'Resolved';

SELECT t.reported_id, p.display_name
FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE category = 'Abuse/Harrasment';

SELECT t.reported_id, p.display_name
FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE action_taken = 'Warning issued';

DELETE FROM tickets
WHERE ticket_id = 11;


-- PROFILE INCIDENT REPORT

SELECT p.display_name, t.ticket_id, t.reason, t.action_taken
FROM tickets t
JOIN profiles p ON t.reported_id = p.user_id
WHERE t.ticket_status = 'Resolved'
AND t.reported_id = 10000004
AND DAY(t.date_resolved) = 2
AND MONTH(t.date_resolved) = 11
AND YEAR(t.date_resolved) = 2026
ORDER BY t.category;


-- PROFILE DELETE MUST BE LAST

DELETE FROM profiles
WHERE user_id = 10000011;