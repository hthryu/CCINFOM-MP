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
(10000001, 'erik', 'erik@gmail.com', '5d41402abc4b2a76b9719d911017c592', 2000, 'Male', 'ADMU', 'Active', FALSE, FALSE),
(10000002, 'ashlyn', 'ashlyn@gmail.com', 'e10adc3949ba59abbe56e057f20f883e', 2001, 'Female', 'DLSU', 'Active', TRUE, FALSE),
(10000003, 'erika', 'eri@gmail.com', '6ffc30aa5548fc4c7edf6b5fe615e7dd', 1999, 'Female', 'UST', 'Inactive', FALSE, FALSE),
(10000004, 'sam', 'sammy@gmail.com', '5bc850c720c7fec8fa4a14e859b4d206', 2002, 'Male', 'UPD', 'Active', FALSE, FALSE),
(10000005, 'osman', 'osman@gmail.com', 'b8d794c48196d514010ce2c2269b4102', 2003, 'Non-binary', 'FEU', 'Active', TRUE, FALSE),
(10000006, 'sophia', 'sophia@gmail.com', '98a1530e387dcfc176d05c69ec8b5423', 2000, 'Female', 'CSB', 'On-hold', FALSE, FALSE),
(10000007, 'enzo', 'enzo@gmail.com', '48a7bef2d04953b6fb6e798fed6188bb', 1998, 'Male', 'MAPUA', 'Active', TRUE, FALSE),
(10000008, 'kai', 'kai@gmail.com', '5e340138c6b363d8368c30b169fcab36', 2001, 'Non-binary', 'NU', 'Banned', FALSE, FALSE),
(10000009, 'gab', 'gab@gmail.com', '030f54291aabd4b06dd68c5599aac0f8', 1997, 'Male', 'PLM', 'Inactive', FALSE, FALSE),
(10000010, 'julia', 'lia@gmail.com', '9f404b72313e73fb951b9f58e78e1935', 2004, 'Female', 'UE', 'Active', TRUE, FALSE),
(10000011, 'admin', 'admin@gmail.com', 'admin123', 2000, 'Non-binary', 'OTHERS', 'Active', FALSE, TRUE);

-- Table 2: interests
CREATE TABLE interests(
    user_id INT(8),
    sexual_orientation ENUM ('Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual') DEFAULT 'Straight',
    preferred_school ENUM ('DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS') DEFAULT 'OTHERS',
    sport ENUM ('Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis' ,'Swimming', 'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others') DEFAULT 'Others',
    hobby ENUM ('Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music', 'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others') DEFAULT 'Others',
    family_preferences ENUM ('No Children', 'Want Children', 'Undecided', 'Fur Parent') DEFAULT 'No Children',
    relationship_goals ENUM ('Long-term', 'Casual', 'Any') DEFAULT 'Any',
    date_updated DATE,
    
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
(10000010, 'Asexual', 'UE', 'Table Tennis', 'Eating', 'Undecided', 'Any', '2026-11-05');


-- Table 3: finances
 CREATE TABLE finances(
    payment_id INT(8) PRIMARY KEY AUTO_INCREMENT,
    user_id INT(8),
    amount DOUBLE,
    payment_status BOOLEAN,
    payment_method ENUM('Credit Card', 'Debit Card', 'E-Wallet', 'Online') DEFAULT 'Credit Card',
    date_paid DATETIME,
    purpose BOOLEAN,

    FOREIGN KEY(user_id) REFERENCES profiles(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
 );


INSERT INTO finances(payment_id, user_id, amount, payment_status, payment_method, date_paid, purpose) VALUES
(1, 10000002, 299.00, TRUE,  'Credit Card', '2026-11-01 09:15:00', TRUE),
(2, 10000005, 299.00, TRUE,  'E-Wallet',    '2026-11-03 13:20:00', TRUE),
(3, 10000007, 299.00, TRUE,  'Debit Card',  '2026-11-05 10:05:00', TRUE),
(4, 10000010, 299.00, TRUE,  'Online',      '2026-11-06 18:40:00', TRUE),
(5, 10000001, 299.00, FALSE, 'Credit Card', '2026-11-07 08:30:00', TRUE),
(6, 10000003, 299.00, FALSE, 'E-Wallet',    '2026-11-07 10:00:00', TRUE),
(7, 10000004, 299.00, FALSE, 'Debit Card',  '2026-11-07 11:45:00', TRUE),
(8, 10000006, 299.00, FALSE, 'Online',      '2026-11-07 13:15:00', TRUE),
(9, 10000008, 299.00, FALSE, 'Credit Card', '2026-11-07 15:20:00', TRUE),
(10, 10000009, 299.00, FALSE, 'E-Wallet',   '2026-11-07 17:05:00', TRUE);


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


INSERT INTO tickets (ticket_id, reporter_id, reported_id, category, reason, ticket_status, date_issued, date_resolved, action_taken) VALUES
(1,10000002,10000004,'Abuse/Harrasment','Sent repeated unwanted messages.','Resolved','2026-11-01 10:00:00','2026-11-02 11:00:00','Warning issued'),
(2,10000003,10000008,'Inappropriate Name','Profile name reported as offensive.','Resolved','2026-11-02 09:30:00','2026-11-03 10:15:00','Username changed'),
(3,10000005,10000001,'Other','Suspicious account behavior.','Pending','2026-11-03 14:00:00',NULL,NULL),
(4,10000007,10000009,'Racism/Sexism','Reported discriminatory remarks.','Open','2026-11-04 16:20:00',NULL,NULL),
(5,10000006,10000002,'Sexual Harassment','Inappropriate comments in chat.','Resolved','2026-11-05 08:45:00','2026-11-06 13:00:00','Account warning applied'),
(6,10000010,10000005,'Abuse/Harrasment','Repeated harassment through messages.','Pending','2026-11-06 12:10:00',NULL,NULL),
(7,10000004,10000007,'Other','Possible fake information on profile.','Resolved','2026-11-07 15:25:00','2026-11-08 09:40:00','Information verified'),
(8,10000009,10000003,'Inappropriate Name','Display name considered inappropriate.','Open','2026-11-08 19:00:00',NULL,NULL),
(9,10000001,10000010,'Sexual Harassment','Unwanted suggestive messages.','Resolved','2026-11-09 11:30:00','2026-11-10 14:45:00','Temporary restriction applied'),
(10,10000008,10000006,'Abuse/Harrasment','Repeated spam and harassment.','Pending','2026-11-10 20:15:00',NULL,NULL);
