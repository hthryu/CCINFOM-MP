-- MySQL Workbench Forward Engineering

SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0;
SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;
SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';

-- -----------------------------------------------------
-- Schema mydb
-- -----------------------------------------------------
-- -----------------------------------------------------
-- Schema manila_college_dating_ms
-- -----------------------------------------------------
DROP SCHEMA IF EXISTS `manila_college_dating_ms` ;

-- -----------------------------------------------------
-- Schema manila_college_dating_ms
-- -----------------------------------------------------
CREATE SCHEMA IF NOT EXISTS `manila_college_dating_ms` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci ;
USE `manila_college_dating_ms` ;

-- -----------------------------------------------------
-- Table `manila_college_dating_ms`.`profiles`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `manila_college_dating_ms`.`profiles` ;

CREATE TABLE IF NOT EXISTS `manila_college_dating_ms`.`profiles` (
  `user_id` INT NOT NULL AUTO_INCREMENT,
  `display_name` VARCHAR(30) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `birthyear` YEAR NOT NULL,
  `gender` ENUM('Male', 'Female', 'Non-binary') NULL DEFAULT 'Non-binary',
  `school` ENUM('DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS') NULL DEFAULT 'OTHERS',
  `account_status` ENUM('Active', 'Inactive', 'On-hold', 'Banned') NULL DEFAULT 'Active',
  `premium_status` TINYINT(1) NULL DEFAULT NULL,
  `access` TINYINT(1) NULL DEFAULT NULL,
  PRIMARY KEY (`user_id`, `display_name`),
  UNIQUE INDEX `display_name` (`display_name` ASC) VISIBLE,
  UNIQUE INDEX `email` (`email` ASC) VISIBLE,
  UNIQUE INDEX `user_id` (`user_id` ASC) VISIBLE)
ENGINE = InnoDB
AUTO_INCREMENT = 10000011
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `manila_college_dating_ms`.`finances`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `manila_college_dating_ms`.`finances` ;

CREATE TABLE IF NOT EXISTS `manila_college_dating_ms`.`finances` (
  `payment_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NULL DEFAULT NULL,
  `amount` DOUBLE NULL DEFAULT NULL,
  `payment_status` TINYINT(1) NULL DEFAULT NULL,
  `payment_method` ENUM('Credit Card', 'Debit Card', 'E-Wallet', 'Online') NULL DEFAULT 'Credit Card',
  `date_paid` DATETIME NULL DEFAULT NULL,
  `purpose` TINYINT(1) NULL DEFAULT NULL,
  PRIMARY KEY (`payment_id`),
  INDEX `user_id` (`user_id` ASC) VISIBLE,
  CONSTRAINT `finances_ibfk_1`
    FOREIGN KEY (`user_id`)
    REFERENCES `manila_college_dating_ms`.`profiles` (`user_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
AUTO_INCREMENT = 11
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `manila_college_dating_ms`.`interests`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `manila_college_dating_ms`.`interests` ;

CREATE TABLE IF NOT EXISTS `manila_college_dating_ms`.`interests` (
  `user_id` INT NOT NULL,
  `sexual_orientation` ENUM('Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual') NULL DEFAULT 'Straight',
  `preferred_school` ENUM('DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS') NULL DEFAULT 'OTHERS',
  `sport` ENUM('Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis', 'Swimming', 'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others') NULL DEFAULT 'Others',
  `hobby` ENUM('Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music', 'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others') NULL DEFAULT 'Others',
  `family_preferences` ENUM('No Children', 'Want Children', 'Undecided', 'Fur Parent') NULL DEFAULT 'No Children',
  `relationship_goals` ENUM('Long-term', 'Casual', 'Any') NULL DEFAULT 'Any',
  `date_updated` DATE NULL DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `interests_ibfk_1`
    FOREIGN KEY (`user_id`)
    REFERENCES `manila_college_dating_ms`.`profiles` (`user_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


-- -----------------------------------------------------
-- Table `manila_college_dating_ms`.`tickets`
-- -----------------------------------------------------
DROP TABLE IF EXISTS `manila_college_dating_ms`.`tickets` ;

CREATE TABLE IF NOT EXISTS `manila_college_dating_ms`.`tickets` (
  `ticket_id` INT NOT NULL AUTO_INCREMENT,
  `reporter_id` INT NULL DEFAULT NULL,
  `reported_id` INT NULL DEFAULT NULL,
  `category` ENUM('Abuse/Harrasment', 'Sexual Harassment', 'Inappropriate Name', 'Racism/Sexism', 'Other') NULL DEFAULT 'Other',
  `reason` MEDIUMTEXT NULL DEFAULT NULL,
  `ticket_status` ENUM('Open', 'Pending', 'Resolved') NULL DEFAULT 'Open',
  `date_issued` DATETIME NULL DEFAULT NULL,
  `date_resolved` DATETIME NULL DEFAULT NULL,
  `action_taken` MEDIUMTEXT NULL DEFAULT NULL,
  PRIMARY KEY (`ticket_id`),
  INDEX `reporter_id` (`reporter_id` ASC) VISIBLE,
  INDEX `reported_id` (`reported_id` ASC) VISIBLE,
  CONSTRAINT `tickets_ibfk_1`
    FOREIGN KEY (`reporter_id`)
    REFERENCES `manila_college_dating_ms`.`profiles` (`user_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT `tickets_ibfk_2`
    FOREIGN KEY (`reported_id`)
    REFERENCES `manila_college_dating_ms`.`profiles` (`user_id`)
    ON DELETE RESTRICT
    ON UPDATE CASCADE)
ENGINE = InnoDB
AUTO_INCREMENT = 11
DEFAULT CHARACTER SET = utf8mb4
COLLATE = utf8mb4_0900_ai_ci;


SET SQL_MODE=@OLD_SQL_MODE;
SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS;
