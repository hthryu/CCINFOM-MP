-- 
DROP DATABASE IF EXISTS Manila_College_Dating_MS;
CREATE DATABASE Manila_College_Dating_MS;
USE Manila_College_Dating_MS;

-- Table 1: profiles
 CREATE TABLE profiles(
    user_id INT(8) AUTO_INCREMENT,
    display_name VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    birthyear YEAR NOT NULL,
    gender ENUM ('Male', 'Female', 'Non-binary') DEFAULT 'Non-binary',
    school ENUM  ('DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS') DEFAULT 'OTHERS',
    account_status ENUM ('Active', 'Inactive', 'On-hold', 'Banned') DEFAULT 'Active',
    premium_status BOOLEAN,
    access BOOLEAN,

   PRIMARY KEY (user_id, display_name),
   UNIQUE (user_id) -- otherwise theres sql syntax issue since im using composite primary keys here to follow the schema
);

INSERT INTO profiles(user_id, display_name, email, password_hash, birthyear, gender, school, account_status, premium_status, access) VALUES
(10000001, 'erik', 'erik@gmail.com', 'DUMMY_TEST_PASSWORD', 2004, 'Male', 'ADMU', 'Active', FALSE, FALSE),
(10000002, 'ashlyn', 'ashlyn@gmail.com', 'DUMMY_TEST_PASSWORD', 2005, 'Female', 'DLSU', 'Active', TRUE, FALSE),
(10000003, 'erika', 'eri@gmail.com', 'DUMMY_TEST_PASSWORD', 2002, 'Female', 'UST', 'Inactive', FALSE, FALSE),
(10000004, 'sam', 'sammy@gmail.com', 'DUMMY_TEST_PASSWORD', 2006, 'Male', 'UPD', 'Active', FALSE, FALSE),
(10000005, 'osman', 'osman@gmail.com', 'DUMMY_TEST_PASSWORD', 2007, 'Non-binary', 'FEU', 'Active', TRUE, FALSE),
(10000006, 'sophia', 'sophia@gmail.com', 'DUMMY_TEST_PASSWORD', 2003, 'Female', 'CSB', 'On-hold', FALSE, FALSE),
(10000007, 'enzo', 'enzo@gmail.com', 'DUMMY_TEST_PASSWORD', 2005, 'Male', 'MAPUA', 'Active', TRUE, FALSE),
(10000008, 'kai', 'kai@gmail.com', 'DUMMY_TEST_PASSWORD', 2004, 'Non-binary', 'NU', 'Banned', FALSE, FALSE),
(10000009, 'gab', 'gab@gmail.com', 'DUMMY_TEST_PASSWORD', 2002, 'Male', 'PLM', 'Inactive', FALSE, FALSE),
(10000010, 'julia', 'lia@gmail.com', 'DUMMY_TEST_PASSWORD', 2008, 'Female', 'UE', 'Active', TRUE, FALSE),
(10000012, 'alex', 'alex12@gmail.com', 'DUMMY_TEST_PASSWORD', 2003, 'Male', 'DLSU', 'Active', TRUE, FALSE),
(10000013, 'bea', 'bea13@gmail.com', 'DUMMY_TEST_PASSWORD', 2006, 'Female', 'ADMU', 'Active', FALSE, FALSE),
(10000014, 'carlos', 'carlos14@gmail.com', 'DUMMY_TEST_PASSWORD', 2004, 'Male', 'UPD', 'Active', TRUE, FALSE),
(10000015, 'dani', 'dani15@gmail.com', 'DUMMY_TEST_PASSWORD', 2007, 'Female', 'UST', 'Active', FALSE, FALSE),
(10000016, 'eli', 'eli16@gmail.com', 'DUMMY_TEST_PASSWORD', 2008, 'Non-binary', 'FEU', 'Active', TRUE, FALSE),
(10000017, 'frances', 'frances17@gmail.com', 'DUMMY_TEST_PASSWORD', 2005, 'Female', 'UPM', 'Active', FALSE, FALSE),
(10000018, 'gabriel', 'gabriel18@gmail.com', 'DUMMY_TEST_PASSWORD', 2003, 'Male', 'PLM', 'Active', TRUE, FALSE),
(10000019, 'hana', 'hana19@gmail.com', 'DUMMY_TEST_PASSWORD', 2006, 'Female', 'NU', 'Active', FALSE, FALSE),
(10000020, 'ian', 'ian20@gmail.com', 'DUMMY_TEST_PASSWORD', 2002, 'Male', 'ADU', 'Active', TRUE, FALSE),
(10000021, 'jules', 'jules21@gmail.com', 'DUMMY_TEST_PASSWORD', 2008, 'Non-binary', 'MAPUA', 'Active', FALSE, FALSE),
(10000022, 'kira', 'kira22@gmail.com', 'DUMMY_TEST_PASSWORD', 2007, 'Female', 'CSB', 'Active', TRUE, FALSE),
(10000023, 'leo', 'leo23@gmail.com', 'DUMMY_TEST_PASSWORD', 2004, 'Male', 'UE', 'Active', FALSE, FALSE),
(10000024, 'mia', 'mia24@gmail.com', 'DUMMY_TEST_PASSWORD', 2006, 'Female', 'CEU', 'Active', TRUE, FALSE),
(10000025, 'noah', 'noah25@gmail.com', 'DUMMY_TEST_PASSWORD', 2003, 'Male', 'LPU', 'Active', FALSE, FALSE),
(10000026, 'oliver', 'oliver26@gmail.com', 'DUMMY_TEST_PASSWORD', 2005, 'Male', 'JRU', 'Active', TRUE, FALSE),
(10000027, 'paula', 'paula27@gmail.com', 'DUMMY_TEST_PASSWORD', 2008, 'Female', 'SBU', 'Active', FALSE, FALSE),
(10000028, 'quinn', 'quinn28@gmail.com', 'DUMMY_TEST_PASSWORD', 2007, 'Non-binary', 'AU', 'Active', TRUE, FALSE),
(10000029, 'riley', 'riley29@gmail.com', 'DUMMY_TEST_PASSWORD', 2004, 'Female', 'LETRAN', 'Active', FALSE, FALSE),
(10000030, 'sean', 'sean30@gmail.com', 'DUMMY_TEST_PASSWORD', 2002, 'Male', 'EAC', 'Inactive', FALSE, FALSE),
(10000031, 'taylor', 'taylor31@gmail.com', 'DUMMY_TEST_PASSWORD', 2008, 'Non-binary', 'OTHERS', 'Active', TRUE, FALSE);

-- Table 2: interests
CREATE TABLE interests(
    user_id INT(8) PRIMARY KEY,
    sexual_orientation ENUM ('Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual') DEFAULT 'Straight',
    preferred_school ENUM ('DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS') DEFAULT 'OTHERS',
    sport ENUM ('Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis' ,'Swimming', 'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others') DEFAULT 'Others',
    hobby ENUM ('Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music', 'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others') DEFAULT 'Others',
    family_preferences ENUM ('No Children', 'Want Children', 'Undecided', 'Fur Parent') DEFAULT 'No Children',
    relationship_goals ENUM ('Long-term', 'Casual', 'Any') DEFAULT 'Any',
    date_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES profiles(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


INSERT INTO interests(user_id, sexual_orientation, preferred_school, sport, hobby, family_preferences, relationship_goals, date_updated)VALUES
(10000001, 'Straight', 'DLSU', 'Basketball', 'Gaming', 'Want Children', 'Long-term', '2026-11-01'),
(10000002, 'Straight', 'ADMU', 'Tennis', 'Reading', 'Undecided', 'Long-term', '2026-11-01'),
(10000003, 'Bisexual', 'UPD', 'Swimming', 'Music', 'No Children', 'Casual', '2026-11-02'),
(10000004, 'Straight', 'UST', 'Badminton', 'Travelling', 'Want Children', 'Any', '2026-11-02'),
(10000005, 'Pansexual', 'FEU', 'Dance', 'Photography', 'Undecided', 'Long-term', '2026-11-03'),
(10000006, 'Straight', 'CSB', 'Volleyball', 'Drawing', 'Fur Parent', 'Long-term', '2026-11-03'),
(10000007, 'Homosexual', 'MAPUA', 'Golf', 'Cooking', 'No Children', 'Casual', '2026-11-04'),
(10000008, 'Queer', 'NU', 'Pickleball', 'Shopping', 'Fur Parent', 'Any', '2026-11-04'),
(10000009, 'Straight', 'PLM', 'Martial Arts', 'Watching', 'Want Children', 'Long-term', '2026-11-05'),
(10000010, 'Asexual', 'UE', 'Table Tennis', 'Eating', 'Undecided', 'Any', '2026-11-05'),
(10000012, 'Straight', 'ADMU', 'Basketball', 'Music', 'Want Children', 'Long-term', '2026-11-11'),
(10000013, 'Straight', 'DLSU', 'Volleyball', 'Reading', 'Undecided', 'Long-term', '2026-11-11'),
(10000014, 'Bisexual', 'UST', 'Swimming', 'Gaming', 'No Children', 'Casual', '2026-11-12'),
(10000015, 'Homosexual', 'UPD', 'Badminton', 'Photography', 'Fur Parent', 'Any', '2026-11-12'),
(10000016, 'Pansexual', 'FEU', 'Dance', 'Drawing', 'Undecided', 'Long-term', '2026-11-13'),
(10000017, 'Straight', 'CSB', 'Tennis', 'Cooking', 'Want Children', 'Casual', '2026-11-13'),
(10000018, 'Homosexual', 'PLM', 'Golf', 'Travelling', 'No Children', 'Long-term', '2026-11-14'),
(10000019, 'Queer', 'NU', 'Pickleball', 'Shopping', 'Fur Parent', 'Any', '2026-11-14'),
(10000020, 'Straight', 'ADU', 'Martial Arts', 'Watching', 'Undecided', 'Long-term', '2026-11-15'),
(10000021, 'Asexual', 'MAPUA', 'Table Tennis', 'Eating', 'No Children', 'Any', '2026-11-15'),
(10000022, 'Bisexual', 'UE', 'Volleyball', 'Partying', 'Want Children', 'Casual', '2026-11-16'),
(10000023, 'Straight', 'CEU', 'Swimming', 'Music', 'Fur Parent', 'Long-term', '2026-11-16'),
(10000024, 'Pansexual', 'LPU', 'Tennis', 'Photography', 'Undecided', 'Any', '2026-11-17'),
(10000025, 'Homosexual', 'JRU', 'Basketball', 'Gaming', 'No Children', 'Casual', '2026-11-17'),
(10000026, 'Straight', 'SBU', 'Badminton', 'Travelling', 'Want Children', 'Long-term', '2026-11-18'),
(10000027, 'Queer', 'AU', 'Dance', 'Drawing', 'Fur Parent', 'Any', '2026-11-18'),
(10000028, 'Bisexual', 'LETRAN', 'Golf', 'Cooking', 'Undecided', 'Casual', '2026-11-19'),
(10000029, 'Straight', 'EAC', 'Pickleball', 'Reading', 'No Children', 'Long-term', '2026-11-19'),
(10000030, 'Asexual', 'OTHERS', 'Martial Arts', 'Shopping', 'Want Children', 'Any', '2026-11-20'),
(10000031, 'Pansexual', 'DLSU', 'Table Tennis', 'Watching', 'Fur Parent', 'Long-term', '2026-11-20');


-- Table 3: finances
CREATE TABLE finances(
    payment_id INT(8) PRIMARY KEY AUTO_INCREMENT,
    user_id INT(8),
    amount DOUBLE,
    payment_status ENUM('Paid', 'Pending', 'Failed', 'Refunded') DEFAULT 'Paid',
    payment_method ENUM('Credit Card', 'Debit Card', 'E-Wallet', 'Online') DEFAULT 'Credit Card',
    date_paid DATETIME,
    purpose BOOLEAN,

    FOREIGN KEY(user_id) REFERENCES profiles(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- One 'Paid' premium payment for each user with premium_status = TRUE (and no one else)
INSERT INTO finances(user_id, amount, payment_status, payment_method, date_paid, purpose)VALUES
(10000002, 299.00, 'Paid', 'Credit Card', '2026-09-14 09:15:00', TRUE),
(10000005, 299.00, 'Paid', 'E-Wallet',    '2026-08-07 13:20:00', TRUE),
(10000007, 299.00, 'Paid', 'Debit Card',  '2026-10-05 10:05:00', TRUE),
(10000010, 299.00, 'Paid', 'Online',      '2026-11-06 18:40:00', TRUE),
(10000012, 299.00, 'Paid', 'Credit Card', '2026-08-21 09:00:00', TRUE),
(10000014, 299.00, 'Paid', 'Debit Card',  '2026-09-29 11:00:00', TRUE),
(10000016, 299.00, 'Paid', 'E-Wallet',    '2026-10-18 14:00:00', TRUE),
(10000018, 299.00, 'Paid', 'Debit Card',  '2026-08-30 08:45:00', TRUE),
(10000020, 299.00, 'Paid', 'E-Wallet',    '2026-11-15 16:20:00', TRUE),
(10000022, 299.00, 'Paid', 'Debit Card',  '2026-09-03 09:10:00', TRUE),
(10000024, 299.00, 'Paid', 'Credit Card', '2026-10-27 11:35:00', TRUE),
(10000026, 299.00, 'Paid', 'Debit Card',  '2026-08-14 15:00:00', TRUE),
(10000028, 299.00, 'Paid', 'Credit Card', '2026-11-19 08:30:00', TRUE),
(10000031, 299.00, 'Paid', 'Online',      '2026-09-22 18:00:00', TRUE);

-- Table 4: tickets
 CREATE TABLE tickets(
    ticket_id INT(8) PRIMARY KEY AUTO_INCREMENT,
    reporter_id INT(8),
    reported_id INT(8),
    category ENUM('Abuse/Harrasment', 'Sexual Harassment', 'Inappropriate Name', 'Racism/Sexism', 'Other') DEFAULT 'Other',
    reason MEDIUMTEXT,
    ticket_status ENUM('Open', 'Pending', 'Resolved') DEFAULT 'Open',
    date_issued DATETIME,
    date_resolved DATETIME,
    action_taken MEDIUMTEXT,

    FOREIGN KEY (reporter_id) REFERENCES profiles(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    FOREIGN KEY (reported_id) REFERENCES profiles(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
 );

INSERT INTO tickets(reporter_id, reported_id, category, reason, ticket_status, date_issued, date_resolved, action_taken)VALUES
(10000002, 10000004, 'Abuse/Harrasment', 'Sent repeated unwanted messages.', 'Resolved', '2026-11-01 10:00:00', '2026-11-02 11:00:00', 'Warning issued'),
(10000003, 10000008, 'Inappropriate Name', 'Profile name reported as offensive.', 'Resolved', '2026-11-02 09:30:00', '2026-11-03 10:15:00', 'Username changed'),
(10000005, 10000001, 'Other', 'Suspicious account behavior.', 'Pending', '2026-11-03 14:00:00', NULL, NULL),
(10000007, 10000009, 'Racism/Sexism', 'Reported discriminatory remarks.', 'Open', '2026-11-04 16:20:00', NULL, NULL),
(10000006, 10000002, 'Sexual Harassment', 'Inappropriate comments in chat.', 'Resolved', '2026-11-05 08:45:00', '2026-11-06 13:00:00', 'Account warning applied'),
(10000010, 10000005, 'Abuse/Harrasment', 'Repeated harassment through messages.', 'Pending', '2026-11-06 12:10:00', NULL, NULL),
(10000004, 10000007, 'Other', 'Possible fake information on profile.', 'Resolved', '2026-11-07 15:25:00', '2026-11-08 09:40:00', 'Information verified'),
(10000009, 10000003, 'Inappropriate Name', 'Display name considered inappropriate.', 'Open', '2026-11-08 19:00:00', NULL, NULL),
(10000001, 10000010, 'Sexual Harassment', 'Unwanted suggestive messages.', 'Resolved', '2026-11-09 11:30:00', '2026-11-10 14:45:00', 'Temporary restriction applied'),
(10000008, 10000006, 'Abuse/Harrasment', 'Repeated spam and harassment.', 'Pending', '2026-11-10 20:15:00', NULL, NULL),
(10000012, 10000013, 'Abuse/Harrasment', 'Repeated unwanted messages.', 'Resolved', '2026-11-11 09:00:00', '2026-11-12 10:00:00', 'Warning issued'),
(10000013, 10000014, 'Sexual Harassment', 'Inappropriate comments were reported.', 'Pending', '2026-11-11 11:30:00', NULL, NULL),
(10000014, 10000015, 'Inappropriate Name', 'Display name was reported for review.', 'Open', '2026-11-12 13:00:00', NULL, NULL),
(10000015, 10000016, 'Racism/Sexism', 'Reported discriminatory remarks.', 'Resolved', '2026-11-12 14:15:00', '2026-11-13 09:30:00', 'Account warning applied'),
(10000016, 10000017, 'Other', 'Suspicious profile activity was reported.', 'Pending', '2026-11-13 10:00:00', NULL, NULL),
(10000017, 10000018, 'Abuse/Harrasment', 'Repeated spam messages.', 'Open', '2026-11-13 12:20:00', NULL, NULL),
(10000018, 10000019, 'Sexual Harassment', 'Unwanted comments were reported.', 'Resolved', '2026-11-14 08:30:00', '2026-11-15 10:00:00', 'Temporary restriction applied'),
(10000019, 10000020, 'Inappropriate Name', 'Username was reported for review.', 'Pending', '2026-11-14 11:45:00', NULL, NULL),
(10000020, 10000021, 'Racism/Sexism', 'Reported discriminatory language.', 'Open', '2026-11-15 13:10:00', NULL, NULL),
(10000021, 10000022, 'Other', 'Possible misleading profile information.', 'Resolved', '2026-11-15 15:30:00', '2026-11-16 09:00:00', 'Information reviewed'),
(10000022, 10000023, 'Abuse/Harrasment', 'Repeated unwanted contact.', 'Pending', '2026-11-16 10:15:00', NULL, NULL),
(10000023, 10000024, 'Sexual Harassment', 'Inappropriate messages were reported.', 'Open', '2026-11-16 14:00:00', NULL, NULL),
(10000024, 10000025, 'Inappropriate Name', 'Reported display name.', 'Resolved', '2026-11-17 09:45:00', '2026-11-18 11:00:00', 'Username changed'),
(10000025, 10000026, 'Racism/Sexism', 'Reported discriminatory remarks.', 'Pending', '2026-11-17 13:30:00', NULL, NULL),
(10000026, 10000027, 'Other', 'Suspicious account behavior.', 'Open', '2026-11-18 10:00:00', NULL, NULL),
(10000027, 10000028, 'Abuse/Harrasment', 'Repeated spam messages.', 'Resolved', '2026-11-18 15:20:00', '2026-11-19 09:15:00', 'Warning issued'),
(10000028, 10000029, 'Sexual Harassment', 'Unwanted comments were reported.', 'Pending', '2026-11-19 11:10:00', NULL, NULL),
(10000029, 10000031, 'Inappropriate Name', 'Display name was reported for review.', 'Open', '2026-11-19 14:40:00', NULL, NULL),
(10000031, 10000012, 'Racism/Sexism', 'Reported discriminatory remarks.', 'Resolved', '2026-11-20 09:00:00', '2026-11-21 10:30:00', 'Account warning applied'),
(10000012, 10000031, 'Other', 'Reported suspicious profile activity.', 'Pending', '2026-11-20 16:00:00', NULL, NULL),
-- Additional tickets: kai (10000008, banned) reported repeatedly
(10000013, 10000008, 'Abuse/Harrasment', 'Sent threatening messages after being blocked.', 'Resolved', '2026-11-21 09:30:00', '2026-11-22 10:00:00', 'Temporary restriction applied'),
(10000015, 10000008, 'Sexual Harassment', 'Sent explicit images without consent.', 'Resolved', '2026-11-22 14:10:00', '2026-11-23 11:20:00', 'Account banned'),
(10000019, 10000008, 'Abuse/Harrasment', 'Created a new account to continue contacting reporter.', 'Resolved', '2026-11-23 16:45:00', '2026-11-24 09:30:00', 'Account banned'),
(10000024, 10000008, 'Other', 'Suspected ban evasion using a different profile.', 'Pending', '2026-11-26 10:05:00', NULL, NULL),
-- Additional tickets: sam (10000004) reported repeatedly
(10000013, 10000004, 'Abuse/Harrasment', 'Kept messaging after being told to stop.', 'Resolved', '2026-11-21 11:15:00', '2026-11-22 15:00:00', 'Warning issued'),
(10000017, 10000004, 'Sexual Harassment', 'Sent inappropriate comments in chat.', 'Pending', '2026-11-23 13:40:00', NULL, NULL),
(10000022, 10000004, 'Abuse/Harrasment', 'Repeated unwanted messages across multiple days.', 'Open', '2026-11-27 09:20:00', NULL, NULL),
-- Additional tickets: leo (10000023) reported repeatedly
(10000019, 10000023, 'Racism/Sexism', 'Made discriminatory remarks in chat.', 'Open', '2026-11-24 12:00:00', NULL, NULL),
(10000027, 10000023, 'Sexual Harassment', 'Unwanted suggestive messages.', 'Pending', '2026-11-25 18:30:00', NULL, NULL),
(10000029, 10000023, 'Abuse/Harrasment', 'Sent repeated spam messages.', 'Open', '2026-11-28 08:50:00', NULL, NULL),
-- Additional tickets: taylor (10000031) reported repeatedly
(10000021, 10000031, 'Other', 'Profile photos appear to belong to someone else.', 'Resolved', '2026-11-24 10:30:00', '2026-11-25 13:15:00', 'Information verified'),
(10000025, 10000031, 'Abuse/Harrasment', 'Sent aggressive messages after unmatching.', 'Pending', '2026-11-29 15:40:00', NULL, NULL);