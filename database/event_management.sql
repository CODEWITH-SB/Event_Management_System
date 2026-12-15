-- Event Management System MySQL Schema (Updated)
-- Host: localhost    Database: event_management

CREATE DATABASE IF NOT EXISTS `event_management` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `event_management`;

SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0;
SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO';

-- ------------------------------------------------------
-- Table structure for table `admins`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `admins`;
CREATE TABLE `admins` (
  `admin_id` int NOT NULL AUTO_INCREMENT,
  `iiuc_id` varchar(7) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`admin_id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `iiuc_id` (`iiuc_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `attendance`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `attendance`;
CREATE TABLE `attendance` (
  `attendance_id` int NOT NULL AUTO_INCREMENT,
  `registration_id` int NOT NULL,
  `check_in_time` datetime(6) DEFAULT NULL,
  `status` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`attendance_id`),
  UNIQUE KEY `registration_id` (`registration_id`),
  CONSTRAINT `fk_attendance_registration` FOREIGN KEY (`registration_id`) REFERENCES `registrations` (`registration_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `event_volunteers`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `event_volunteers`;
CREATE TABLE `event_volunteers` (
  `event_volunteer_id` int NOT NULL AUTO_INCREMENT,
  `event_id` int NOT NULL,
  `volunteer_id` int NOT NULL,
  PRIMARY KEY (`event_volunteer_id`),
  UNIQUE KEY `uq_event_volunteer` (`event_id`,`volunteer_id`),
  KEY `fk_ev_volunteer` (`volunteer_id`),
  CONSTRAINT `fk_ev_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_ev_volunteer` FOREIGN KEY (`volunteer_id`) REFERENCES `volunteers` (`volunteer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `events`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `events`;
CREATE TABLE `events` (
  `event_id` int NOT NULL AUTO_INCREMENT,
  `admin_id` int NOT NULL,
  `venue_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_start` datetime(6) NOT NULL,
  `event_end` datetime(6) NOT NULL,
  `venue` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `registration_fee` decimal(10,2) NOT NULL,
  `max_participants` int NOT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Upcoming',
  `status_overridden` tinyint(1) NOT NULL DEFAULT '0',
  `event_name_normalized` varchar(150) COLLATE utf8mb4_unicode_ci GENERATED ALWAYS AS (lower(trim(`event_name`))) STORED,
  PRIMARY KEY (`event_id`),
  UNIQUE KEY `uq_event_name_normalized` (`event_name_normalized`),
  KEY `fk_events_admin` (`admin_id`),
  KEY `fk_events_venue` (`venue_id`),
  CONSTRAINT `fk_events_admin` FOREIGN KEY (`admin_id`) REFERENCES `admins` (`admin_id`),
  CONSTRAINT `fk_events_venue` FOREIGN KEY (`venue_id`) REFERENCES `venues` (`venue_id`) ON DELETE RESTRICT,
  CONSTRAINT `chk_event_fee` CHECK ((`registration_fee` >= 0)),
  CONSTRAINT `chk_event_seats` CHECK ((`max_participants` > 0)),
  CONSTRAINT `chk_event_status` CHECK ((`status` in (_utf8mb4'Upcoming',_utf8mb4'Ongoing',_utf8mb4'Completed',_utf8mb4'Cancelled'))),
  CONSTRAINT `chk_event_times` CHECK ((`event_end` > `event_start`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `feedback`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `feedback`;
CREATE TABLE `feedback` (
  `feedback_id` int NOT NULL AUTO_INCREMENT,
  `registration_id` int NOT NULL,
  `rating` smallint NOT NULL,
  `comments` text COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`feedback_id`),
  UNIQUE KEY `registration_id` (`registration_id`),
  CONSTRAINT `fk_feedback_registration` FOREIGN KEY (`registration_id`) REFERENCES `registrations` (`registration_id`),
  CONSTRAINT `chk_feedback_rating` CHECK ((`rating` between 1 and 5))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `participants`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `participants`;
CREATE TABLE `participants` (
  `participant_id` int NOT NULL AUTO_INCREMENT,
  `iiuc_id` varchar(7) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`participant_id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `student_id` (`student_id`),
  UNIQUE KEY `uq_participant_phone` (`phone`),
  UNIQUE KEY `iiuc_id` (`iiuc_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `registrations`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `registrations`;
CREATE TABLE `registrations` (
  `registration_id` int NOT NULL AUTO_INCREMENT,
  `participant_id` int NOT NULL,
  `event_id` int NOT NULL,
  `registration_date` datetime(6) DEFAULT CURRENT_TIMESTAMP(6),
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  PRIMARY KEY (`registration_id`),
  UNIQUE KEY `uq_participant_event` (`participant_id`,`event_id`),
  KEY `fk_registration_event` (`event_id`),
  CONSTRAINT `fk_registration_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_registration_participant` FOREIGN KEY (`participant_id`) REFERENCES `participants` (`participant_id`),
  CONSTRAINT `chk_registration_status` CHECK ((`status` in (_utf8mb4'pending',_utf8mb4'confirmed',_utf8mb4'cancelled')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `task_assignments`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `task_assignments`;
CREATE TABLE `task_assignments` (
  `assignment_id` int NOT NULL AUTO_INCREMENT,
  `task_id` int NOT NULL,
  `event_id` int NOT NULL,
  `volunteer_id` int NOT NULL,
  `start_time` datetime(6) NOT NULL,
  `end_time` datetime(6) NOT NULL,
  `status` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`assignment_id`),
  UNIQUE KEY `uq_task_volunteer` (`task_id`,`volunteer_id`),
  KEY `fk_assignment_task_event` (`task_id`,`event_id`),
  KEY `fk_assignment_event_volunteer` (`event_id`,`volunteer_id`),
  CONSTRAINT `fk_assignment_event_volunteer` FOREIGN KEY (`event_id`, `volunteer_id`) REFERENCES `event_volunteers` (`event_id`, `volunteer_id`),
  CONSTRAINT `fk_assignment_task_event` FOREIGN KEY (`task_id`, `event_id`) REFERENCES `tasks` (`task_id`, `event_id`),
  CONSTRAINT `chk_assignment_time` CHECK ((`end_time` > `start_time`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `tasks`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `tasks`;
CREATE TABLE `tasks` (
  `task_id` int NOT NULL AUTO_INCREMENT,
  `event_id` int NOT NULL,
  `task_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`task_id`),
  UNIQUE KEY `uq_task_event` (`task_id`,`event_id`),
  KEY `fk_tasks_event` (`event_id`),
  CONSTRAINT `fk_tasks_event` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `transactions`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `transactions`;
CREATE TABLE `transactions` (
  `transaction_id` int NOT NULL AUTO_INCREMENT,
  `registration_id` int NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `payment_method` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sender_mobile` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `account_holder_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_reference` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gateway_session_id` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `idempotency_key` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payment_date` datetime(6) DEFAULT NULL,
  `payment_status` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `verified_by_admin_id` int DEFAULT NULL,
  `verified_at` datetime(6) DEFAULT NULL,
  `rejection_reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `successful_registration_id` int GENERATED ALWAYS AS ((case when (`payment_status` = _utf8mb4'successful') then `registration_id` else NULL end)) STORED,
  PRIMARY KEY (`transaction_id`),
  UNIQUE KEY `idempotency_key` (`idempotency_key`),
  UNIQUE KEY `transaction_reference` (`transaction_reference`),
  UNIQUE KEY `uq_successful_payment` (`successful_registration_id`),
  KEY `fk_transaction_registration` (`registration_id`),
  KEY `fk_transaction_admin` (`verified_by_admin_id`),
  CONSTRAINT `fk_transaction_admin` FOREIGN KEY (`verified_by_admin_id`) REFERENCES `admins` (`admin_id`),
  CONSTRAINT `fk_transaction_registration` FOREIGN KEY (`registration_id`) REFERENCES `registrations` (`registration_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `venues`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `venues`;
CREATE TABLE `venues` (
  `venue_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `venue_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `venue_name_normalized` varchar(150) COLLATE utf8mb4_unicode_ci GENERATED ALWAYS AS (lower(trim(`venue_name`))) STORED,
  `location` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `max_capacity` int NOT NULL,
  PRIMARY KEY (`venue_id`),
  UNIQUE KEY `uq_venue_name_normalized` (`venue_name_normalized`),
  CONSTRAINT `chk_venue_capacity` CHECK ((`max_capacity` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------
-- Table structure for table `volunteers`
-- ------------------------------------------------------
DROP TABLE IF EXISTS `volunteers`;
CREATE TABLE `volunteers` (
  `volunteer_id` int NOT NULL AUTO_INCREMENT,
  `iiuc_id` varchar(7) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`volunteer_id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `uq_volunteer_phone` (`phone`),
  UNIQUE KEY `iiuc_id` (`iiuc_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS;
SET SQL_MODE=@OLD_SQL_MODE;
