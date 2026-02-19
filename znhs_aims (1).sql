-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Feb 19, 2026 at 11:01 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `znhs_aims`
--

-- --------------------------------------------------------

--
-- Table structure for table `announcements`
--

CREATE TABLE `announcements` (
  `id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `body` text NOT NULL,
  `date` datetime DEFAULT current_timestamp(),
  `priority` enum('normal','high','urgent') DEFAULT 'normal',
  `class_id` int(11) DEFAULT NULL,
  `subject` varchar(100) DEFAULT NULL,
  `visibility` enum('students','staff','all') DEFAULT 'all',
  `created_by` int(11) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `announcements`
--

INSERT INTO `announcements` (`id`, `title`, `body`, `date`, `priority`, `class_id`, `subject`, `visibility`, `created_by`, `created_at`, `updated_at`) VALUES
(14, 'dasd', 'as', '2026-02-19 21:45:57', 'normal', 10, NULL, 'all', 19, '2026-02-19 21:45:57', '2026-02-19 21:45:57'),
(15, 'as', 'dasd', '2026-02-19 21:49:14', 'normal', 10, 'Filipino', 'all', 19, '2026-02-19 21:49:14', '2026-02-19 21:49:14');

-- --------------------------------------------------------

--
-- Table structure for table `attendances`
--

CREATE TABLE `attendances` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `date` datetime NOT NULL,
  `status` enum('present','absent','late','excused') NOT NULL,
  `subject` varchar(100) DEFAULT NULL,
  `remarks` varchar(500) DEFAULT NULL,
  `marked_by` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `attendances`
--

INSERT INTO `attendances` (`id`, `student_id`, `date`, `status`, `subject`, `remarks`, `marked_by`, `created_at`) VALUES
(64, 53, '2026-02-19 12:00:00', 'absent', 'Mathematics', NULL, 20, '2026-02-19 20:42:33'),
(65, 53, '2026-02-19 12:00:00', 'late', 'Filipino', NULL, 19, '2026-02-19 20:44:14'),
(66, 53, '2026-02-20 12:00:00', 'present', 'Mathematics', NULL, 20, '2026-02-19 20:45:40'),
(67, 53, '2026-02-20 12:00:00', 'late', 'Filipino', NULL, 19, '2026-02-19 20:45:46'),
(68, 53, '2026-02-21 12:00:00', 'present', 'Filipino', NULL, 19, '2026-02-19 20:47:04'),
(69, 53, '2026-02-21 12:00:00', 'excused', 'Mathematics', NULL, 20, '2026-02-19 20:47:15'),
(70, 54, '2026-02-21 12:00:00', 'absent', 'Mathematics', NULL, 20, '2026-02-19 20:51:36'),
(71, 54, '2026-02-19 12:00:00', 'absent', 'Filipino', NULL, 19, '2026-02-19 20:51:53'),
(72, 54, '2026-02-19 12:00:00', 'excused', 'Mathematics', NULL, 20, '2026-02-19 20:52:01');

-- --------------------------------------------------------

--
-- Table structure for table `classes`
--

CREATE TABLE `classes` (
  `id` int(11) NOT NULL,
  `grade_level` varchar(20) NOT NULL,
  `section` varchar(30) NOT NULL,
  `room` varchar(50) DEFAULT NULL,
  `school_year` varchar(20) NOT NULL DEFAULT '2024-2025',
  `adviser_id` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `classes`
--

INSERT INTO `classes` (`id`, `grade_level`, `section`, `room`, `school_year`, `adviser_id`, `created_at`, `updated_at`) VALUES
(10, 'Grade 7', 'Sampaguita', NULL, '2024-2025', 19, '2026-02-17 00:11:37', '2026-02-17 00:11:37'),
(11, 'Grade 7', 'Orchid', NULL, '2024-2025', 20, '2026-02-17 00:11:37', '2026-02-19 20:19:02');

-- --------------------------------------------------------

--
-- Table structure for table `class_teachers`
--

CREATE TABLE `class_teachers` (
  `id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `staff_id` int(11) NOT NULL,
  `subject` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `class_teachers`
--

INSERT INTO `class_teachers` (`id`, `class_id`, `staff_id`, `subject`) VALUES
(16, 10, 19, 'Filipino'),
(17, 11, 19, 'English'),
(18, 11, 20, 'Science'),
(19, 10, 20, 'Mathematics');

-- --------------------------------------------------------

--
-- Table structure for table `events`
--

CREATE TABLE `events` (
  `id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `date` datetime NOT NULL,
  `created_by` int(11) NOT NULL,
  `visibility` enum('students','staff','all') DEFAULT 'all',
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `events`
--

INSERT INTO `events` (`id`, `title`, `description`, `date`, `created_by`, `visibility`, `created_at`, `updated_at`) VALUES
(6, 'asdsadsad', 'asdasd', '2026-02-20 02:30:00', 2, 'all', '2026-02-19 21:25:49', '2026-02-19 21:25:49');

-- --------------------------------------------------------

--
-- Table structure for table `grades`
--

CREATE TABLE `grades` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `subject` varchar(100) NOT NULL,
  `q1` decimal(5,2) DEFAULT NULL,
  `q2` decimal(5,2) DEFAULT NULL,
  `q3` decimal(5,2) DEFAULT NULL,
  `q4` decimal(5,2) DEFAULT NULL,
  `final` decimal(5,2) DEFAULT NULL,
  `school_year` varchar(20) NOT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `grades`
--

INSERT INTO `grades` (`id`, `student_id`, `subject`, `q1`, `q2`, `q3`, `q4`, `final`, `school_year`, `created_by`, `created_at`, `updated_at`) VALUES
(36, 53, 'Filipino', 90.00, 90.00, 90.00, 86.00, 89.00, '2024-2025', 19, '2026-02-17 07:17:49', '2026-02-19 21:21:49'),
(37, 55, 'English', 90.00, NULL, NULL, NULL, 23.00, '2024-2025', 19, '2026-02-19 19:36:35', '2026-02-19 19:36:35'),
(38, 54, 'Filipino', 85.00, NULL, NULL, NULL, 21.00, '2024-2025', 19, '2026-02-19 20:15:18', '2026-02-19 20:15:18'),
(39, 55, 'Science', 90.00, 90.00, 90.00, 85.00, 89.00, '2024-2025', 20, '2026-02-19 21:17:15', '2026-02-19 21:17:18'),
(40, 53, 'Mathematics', 96.00, 97.00, 87.00, 88.00, 92.00, '2024-2025', 20, '2026-02-19 21:17:38', '2026-02-19 21:17:43'),
(41, 56, 'Mathematics', 96.00, 80.00, 75.00, 94.00, 86.00, '2024-2025', 20, '2026-02-19 21:17:46', '2026-02-19 21:17:53'),
(42, 54, 'Mathematics', 80.00, 75.00, 75.00, 75.00, 76.00, '2024-2025', 20, '2026-02-19 21:17:55', '2026-02-19 21:18:03');

-- --------------------------------------------------------

--
-- Table structure for table `materials`
--

CREATE TABLE `materials` (
  `id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `type` enum('document','video','link','assignment') NOT NULL,
  `file_url` varchar(500) NOT NULL,
  `file_name` varchar(255) DEFAULT NULL,
  `file_size` int(11) DEFAULT NULL,
  `subject` varchar(100) NOT NULL,
  `class_id` int(11) NOT NULL,
  `uploaded_by` int(11) NOT NULL,
  `due_date` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `materials`
--

INSERT INTO `materials` (`id`, `title`, `description`, `type`, `file_url`, `file_name`, `file_size`, `subject`, `class_id`, `uploaded_by`, `due_date`, `created_at`) VALUES
(7, 'asd', 'fasfsda', 'assignment', '/uploads/materials/1771534847868-537560066.pdf', 'sample-local-pdf.pdf', 49672, 'Mathematics', 10, 20, NULL, '2026-02-19 21:00:47'),
(8, 'sdf', 'asdfsdaf', 'document', '/uploads/materials/1771534886565-153006872.pdf', 'sample-local-pdf.pdf', 49672, 'Mathematics', 10, 20, NULL, '2026-02-19 21:01:26');

-- --------------------------------------------------------

--
-- Table structure for table `password_resets`
--

CREATE TABLE `password_resets` (
  `id` int(11) NOT NULL,
  `email` varchar(255) NOT NULL,
  `otp_hash` varchar(255) NOT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `staff`
--

CREATE TABLE `staff` (
  `id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `id_number` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('teacher','admin') NOT NULL,
  `subjects` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL COMMENT 'Array of subject strings' CHECK (json_valid(`subjects`)),
  `contact` varchar(255) DEFAULT NULL,
  `avatar` varchar(500) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `staff`
--

INSERT INTO `staff` (`id`, `name`, `email`, `id_number`, `password_hash`, `role`, `subjects`, `contact`, `avatar`, `created_at`, `updated_at`) VALUES
(2, 'Admin User', 'admin@znhs.edu.ph', 'ADMIN001', '$2a$10$HJusLuw.1OXKrOV7Z6Brd.XnYBfnm0dxN3y3rUe50uQV4yapPTb52', 'admin', '[\"Administration\"]', '09171234567', '/uploads/avatars/1771277230356-215223534.png', '2025-11-02 00:17:47', '2026-02-16 21:27:10'),
(19, 'Leonora Briones', 'levitas@gmail.com', 'T1-0123456789', '$2a$10$9nElrjad8W19mIF.4fqjQuJ2ICCWkkkBmjY4alk0gGd2F06b18ha6', 'teacher', '[\"English\",\"Filipino\"]', 'Eula@gmail.com', NULL, '2026-02-17 00:11:37', '2026-02-17 00:11:37'),
(20, 'Korina Sanchez', 'levita@gmail.com', 'T1-0203040506', '$2a$10$60qsvUEDWKb65d.NcFPeDOnWzDy0U7T16YXqfOU2SEfrJyJXajyiq', 'teacher', '[\"Mathematics\",\"Science\"]', 'levitas@gmail.com', NULL, '2026-02-19 20:19:02', '2026-02-19 20:19:02');

-- --------------------------------------------------------

--
-- Table structure for table `staff_assigned_classes`
--

CREATE TABLE `staff_assigned_classes` (
  `staff_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `staff_assigned_classes`
--

INSERT INTO `staff_assigned_classes` (`staff_id`, `class_id`) VALUES
(19, 10),
(19, 11),
(20, 10),
(20, 11);

-- --------------------------------------------------------

--
-- Table structure for table `staff_registry`
--

CREATE TABLE `staff_registry` (
  `id` int(11) NOT NULL,
  `id_number` varchar(255) NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `staff_registry`
--

INSERT INTO `staff_registry` (`id`, `id_number`, `name`, `created_at`, `updated_at`) VALUES
(21, 'T1-0123456789', 'Leonora Briones', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(22, 'T1-2233445566', 'Benjamin Magalong', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(23, 'T1-3344556677', 'Miriam Defensor Santiago', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(24, 'T1-4455667788', 'Onofre Pagsanghan', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(25, 'T1-5566778899', 'Fe Del Mundo', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(26, 'T1-6677889900', 'Jose Dalisay Jr.', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(27, 'T1-7788990011', 'Ambeth Ocampo', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(28, 'T1-8899001122', 'Butch Dalisay', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(29, 'T1-9900112233', 'Solita Monsod', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(30, 'T1-1011121314', 'Randy David', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(31, 'T1-2122232425', 'Jessica Soho', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(32, 'T1-3132333435', 'Kara David', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(33, 'T1-4142434445', 'Howie Severino', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(34, 'T1-5152535455', 'Lourd De Veyra', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(35, 'T1-6162636465', 'Ed Caluag', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(36, 'T1-7172737475', 'Vicky Morales', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(37, 'T1-8182838485', 'Mel Tiangco', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(38, 'T1-9192939495', 'Mike Enriquez', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(39, 'T1-0203040506', 'Korina Sanchez', '2026-02-16 23:31:10', '2026-02-16 23:31:10'),
(40, 'T1-1213141516', 'Noli De Castro', '2026-02-16 23:31:10', '2026-02-16 23:31:10');

-- --------------------------------------------------------

--
-- Table structure for table `students`
--

CREATE TABLE `students` (
  `id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `id_number` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `grade_level` varchar(20) NOT NULL,
  `section` varchar(30) NOT NULL,
  `class_id` int(11) DEFAULT NULL,
  `contact` varchar(255) DEFAULT NULL,
  `address` varchar(500) DEFAULT NULL,
  `avatar` varchar(500) DEFAULT NULL,
  `role` varchar(20) DEFAULT 'student',
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `students`
--

INSERT INTO `students` (`id`, `name`, `email`, `id_number`, `password_hash`, `grade_level`, `section`, `class_id`, `contact`, `address`, `avatar`, `role`, `created_at`, `updated_at`) VALUES
(53, 'Eula Valdez', 'Eula@gmail.com', '01-6262737', '$2a$10$sZ/ZgaHE8yq.fo9UWxGvueXz12u75mCh6XhRnCvt.jiORgMXq4QtS', 'Grade 7', 'Sampaguita', 10, '099999999999', NULL, NULL, 'student', '2026-02-16 23:13:21', '2026-02-17 00:11:37'),
(54, 'Jean Garcia', 'j@gmail.com', '01-7373848', '$2a$10$JbFYdsJSsBrrD/q/1GqnoueuOEs9ePiTpEJ0VYIj4Uq6.S1zDVt/6', 'Grade 7', 'Sampaguita', NULL, 'eula@gmail.com', NULL, NULL, 'student', '2026-02-19 19:21:44', '2026-02-19 19:21:44'),
(55, 'Dingdong Dantes', 'd@gmail.com', '01-1313242', '$2a$10$/sKDAzNyNq4y9eWYCrgXveILsxAZ7YDDv4MKbJGcH/Vgi78sL/p7K', 'Grade 7', 'Orchid', 11, '09388068108', NULL, NULL, 'student', '2026-02-19 19:24:28', '2026-02-19 20:19:02'),
(56, 'Gladys Reyes', 'g@gmail.com', '01-8484959', '$2a$10$rAA1A2NaRF7RJkZC30G6ruUE.4OJC9tKRCMxdqoU3z4e9eqnEDBYe', 'Grade 7', 'Sampaguita', NULL, '09388068108', NULL, NULL, 'student', '2026-02-19 19:30:08', '2026-02-19 19:30:08');

-- --------------------------------------------------------

--
-- Table structure for table `student_registry`
--

CREATE TABLE `student_registry` (
  `id` int(11) NOT NULL,
  `id_number` varchar(255) NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `year_level` varchar(20) DEFAULT NULL,
  `section` varchar(30) DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `student_registry`
--

INSERT INTO `student_registry` (`id`, `id_number`, `name`, `year_level`, `section`, `created_at`, `updated_at`) VALUES
(151, '01-1002938', 'Juan Dela Cruz', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(152, '01-2293847', 'Maria Clara Santos', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(153, '01-3384756', 'Jose Rizalino Reyes', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(154, '01-4475638', 'Angelica Panganiban', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(155, '01-5563829', 'Ricardo Dalisay', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(156, '01-6652748', 'Liza Soberano', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(157, '01-7741659', 'Enrique Gil', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(158, '01-8830561', 'Bea Alonzo', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(159, '01-9929472', 'John Lloyd Cruz', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(160, '01-0018364', 'Catriona Gray', 'Grade 7', 'Wegener', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(161, '01-1127456', 'Antonio Luna', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(162, '01-2236547', 'Gabriela Silang', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(163, '01-3345638', 'Melchora Aquino', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(164, '01-4454729', 'Andres Bonifacio', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(165, '01-5563810', 'Emilio Aguinaldo', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(166, '01-6672901', 'Apolinario Mabini', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(167, '01-7781092', 'Marcelo Del Pilar', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(168, '01-8890183', 'Lapu-Lapu Dimagiba', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(169, '01-9901274', 'Francisco Balagtas', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(170, '01-0012365', 'Gregorio Del Pilar', 'Grade 7', 'ICT', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(171, '01-1223344', 'Mateo Guidicelli', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(172, '01-2334455', 'Sarah Geronimo', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(173, '01-3445566', 'Gerald Anderson', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(174, '01-4556677', 'Julia Barretto', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(175, '01-5667788', 'Daniel Padilla', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(176, '01-6778899', 'Kathryn Bernardo', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(177, '01-7889900', 'Joshua Garcia', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(178, '01-8990011', 'Janella Salvador', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(179, '01-9001122', 'James Reid', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(180, '01-0112233', 'Nadine Lustre', 'Grade 7', 'Pilot', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(181, '01-1010101', 'Ramon Magsaysay', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(182, '01-2020202', 'Corazon Aquino', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(183, '01-3030303', 'Ferdinand Marcos Jr.', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(184, '01-4040404', 'Gloria Arroyo', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(185, '01-5050505', 'Joseph Estrada', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(186, '01-6060606', 'Fidel Ramos', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(187, '01-7070707', 'Benigno Aquino III', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(188, '01-8080808', 'Rodrigo Duterte', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(189, '01-9090909', 'Manuel Quezon', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(190, '01-0101010', 'Sergio Osmeña', 'Grade 7', 'Chrysanthemum', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(191, '01-1112223', 'Dina Bonnevie', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(192, '01-2223334', 'Vic Sotto', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(193, '01-3334445', 'Joey De Leon', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(194, '01-4445556', 'Tito Sotto', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(195, '01-5556667', 'Pia Wurtzbach', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(196, '01-6667778', 'Megan Young', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(197, '01-7778889', 'Gloria Diaz', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(198, '01-8889990', 'Margarita Moran', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(199, '01-9990001', 'Venus Raj', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(200, '01-0001112', 'Shamcey Supsup', 'Grade 7', 'Rose', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(201, '01-1212323', 'Isko Moreno', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(202, '01-2323434', 'Vico Sotto', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(203, '01-3434545', 'Vilma Santos', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(204, '01-4545656', 'Nora Aunor', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(205, '01-5656767', 'Sharon Cuneta', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(206, '01-6767878', 'Maricel Soriano', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(207, '01-7878989', 'Judy Ann Santos', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(208, '01-8989090', 'Claudine Barretto', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(209, '01-9090101', 'Angel Locsin', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(210, '01-0101212', 'Marian Rivera', 'Grade 7', 'Gumagela', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(211, '01-1313242', 'Dingdong Dantes', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(212, '01-2424353', 'Piolo Pascual', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(213, '01-3535464', 'Jericho Rosales', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(214, '01-4646575', 'Coco Martin', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(215, '01-5757686', 'Alden Richards', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(216, '01-6868797', 'Maine Mendoza', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(217, '01-7979808', 'Vice Ganda', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(218, '01-8080919', 'Anne Curtis', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(219, '01-9191020', 'Vhong Navarro', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(220, '01-0202131', 'Billy Crawford', 'Grade 7', 'Orchid', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(221, '01-1414252', 'Lea Salonga', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(222, '01-2525363', 'Gary Valenciano', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(223, '01-3636474', 'Martin Nievera', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(224, '01-4747585', 'Regine Velasquez', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(225, '01-5858696', 'Ogie Alcasid', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(226, '01-6969707', 'Sarah Lahbati', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(227, '01-7070818', 'Richard Gutierrez', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(228, '01-8181929', 'Raymond Gutierrez', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(229, '01-9292030', 'Ruffa Gutierrez', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(230, '01-0303141', 'Eddie Gutierrez', 'Grade 7', 'Lavender', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(231, '01-1515262', 'Dolphy Quizon', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(232, '01-2626373', 'Vicente Sotto', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(233, '01-3737484', 'Paquito Diaz', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(234, '01-4848595', 'Eddie Garcia', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(235, '01-5959606', 'Fernando Poe Jr.', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(236, '01-6060717', 'Susan Roces', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(237, '01-7171828', 'Sheryl Cruz', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(238, '01-8282939', 'Manilyn Reynes', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(239, '01-9393040', 'Kristina Paner', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(240, '01-0404151', 'Janno Gibbs', 'Grade 7', 'Dahlia', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(241, '01-1616272', 'Arnel Pineda', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(242, '01-2727383', 'Charice Pempengco', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(243, '01-3838494', 'Bamboo Mañalac', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(244, '01-4949505', 'Ely Buendia', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(245, '01-5050616', 'Rico Blanco', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(246, '01-6161727', 'Chito Miranda', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(247, '01-7272838', 'Kean Cipriano', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(248, '01-8383949', 'Yeng Constantino', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(249, '01-9494050', 'Moira Dela Torre', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(250, '01-0505161', 'Zack Tabudlo', 'Grade 7', 'Anturium', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(251, '01-1717282', 'Paolo Ballesteros', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(252, '01-2828393', 'Wally Bayola', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(253, '01-3939404', 'Jose Manalo', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(254, '01-4040515', 'Ryan Agoncillo', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(255, '01-5151626', 'Judy Ann Santos', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(256, '01-6262737', 'Eula Valdez', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(257, '01-7373848', 'Jean Garcia', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(258, '01-8484959', 'Gladys Reyes', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(259, '01-9595060', 'Sunshine Dizon', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(260, '01-0606171', 'Iza Calzado', 'Grade 7', 'Sampaguita', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(261, '01-1818292', 'Manny Pacquiao', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(262, '01-2929303', 'Jinkee Pacquiao', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(263, '01-3030414', 'Efren Bata Reyes', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(264, '01-4141525', 'Paeng Nepomuceno', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(265, '01-5252636', 'Hidilyn Diaz', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(266, '01-6363747', 'Carlos Yulo', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(267, '01-7474858', 'EJ Obiena', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(268, '01-8585969', 'Margielyn Didal', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(269, '01-9696070', 'Nesthy Petecio', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(270, '01-0707181', 'Eumir Marcial', 'Grade 7', 'Sunflower', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(271, '01-1919202', 'Robin Padilla', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(272, '01-2020313', 'Mariel Rodriguez', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(273, '01-3131424', 'Kylie Padilla', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(274, '01-4242535', 'Aljur Abrenica', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(275, '01-5353646', 'Vin Abrenica', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(276, '01-6464757', 'Sophie Albert', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(277, '01-7575868', 'Bela Padilla', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(278, '01-8686979', 'Dani Barretto', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(279, '01-9797080', 'Claudia Barretto', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(280, '01-0808191', 'Leon Barretto', 'Grade 7', 'Adelfa', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(281, '01-1111333', 'Lorna Tolentino', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(282, '01-2222444', 'Amy Austria', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(283, '01-3333555', 'Tonton Gutierrez', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(284, '01-4444666', 'Christopher De Leon', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(285, '01-5555777', 'Sandy Andolong', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(286, '01-6666888', 'Ian Veneracion', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(287, '01-7777999', 'Jodi Sta. Maria', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(288, '01-8888000', 'Richard Yap', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(289, '01-9999111', 'Alice Dixson', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(290, '01-0000222', 'Gelli De Belen', 'Grade 7', 'Daffodil', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(291, '01-1212454', 'Kim Chiu', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(292, '01-2323565', 'Xian Lim', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(293, '01-3434676', 'Maja Salvador', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(294, '01-4545787', 'Rans Rifol', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(295, '01-5656898', 'Belle Mariano', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(296, '01-6767909', 'Donny Pangilinan', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(297, '01-7878010', 'Andrea Brillantes', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(298, '01-8989121', 'Seth Fedelin', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(299, '01-9090232', 'Kyle Echarri', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(300, '01-0101343', 'Francine Diaz', 'Grade 7', 'Iris', '2026-02-16 22:54:35', '2026-02-16 22:54:35'),
(301, '01-2222222', NULL, 'Grade 7', 'STE', '2026-02-16 23:15:37', '2026-02-16 23:15:37');

-- --------------------------------------------------------

--
-- Table structure for table `submissions`
--

CREATE TABLE `submissions` (
  `id` int(11) NOT NULL,
  `material_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `file_url` varchar(500) NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_size` int(11) DEFAULT NULL,
  `comments` text DEFAULT NULL,
  `status` enum('submitted','graded','late') DEFAULT 'submitted',
  `score` decimal(5,2) DEFAULT NULL,
  `feedback` text DEFAULT NULL,
  `submitted_at` datetime DEFAULT current_timestamp(),
  `graded_at` datetime DEFAULT NULL,
  `graded_by` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `announcements`
--
ALTER TABLE `announcements`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_announcements_date` (`date`),
  ADD KEY `fk_announcements_class` (`class_id`),
  ADD KEY `fk_announcements_created_by` (`created_by`);

--
-- Indexes for table `attendances`
--
ALTER TABLE `attendances`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_attendances_student_date` (`student_id`,`date`),
  ADD KEY `idx_attendances_date` (`date`),
  ADD KEY `fk_attendances_marked_by` (`marked_by`);

--
-- Indexes for table `classes`
--
ALTER TABLE `classes`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_classes_grade_section_year` (`grade_level`,`section`,`school_year`),
  ADD KEY `fk_classes_adviser` (`adviser_id`);

--
-- Indexes for table `class_teachers`
--
ALTER TABLE `class_teachers`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_ct_class` (`class_id`),
  ADD KEY `fk_ct_staff` (`staff_id`);

--
-- Indexes for table `events`
--
ALTER TABLE `events`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_events_date` (`date`),
  ADD KEY `fk_events_created_by` (`created_by`);

--
-- Indexes for table `grades`
--
ALTER TABLE `grades`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_grades_student_subject` (`student_id`,`subject`),
  ADD KEY `fk_grades_created_by` (`created_by`);

--
-- Indexes for table `materials`
--
ALTER TABLE `materials`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_materials_class` (`class_id`),
  ADD KEY `fk_materials_uploaded_by` (`uploaded_by`);

--
-- Indexes for table `password_resets`
--
ALTER TABLE `password_resets`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_password_resets_email` (`email`);

--
-- Indexes for table `staff`
--
ALTER TABLE `staff`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uk_staff_email` (`email`),
  ADD UNIQUE KEY `uk_staff_id_number` (`id_number`);

--
-- Indexes for table `staff_assigned_classes`
--
ALTER TABLE `staff_assigned_classes`
  ADD PRIMARY KEY (`staff_id`,`class_id`),
  ADD KEY `fk_sac_class` (`class_id`);

--
-- Indexes for table `staff_registry`
--
ALTER TABLE `staff_registry`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `id_number` (`id_number`);

--
-- Indexes for table `students`
--
ALTER TABLE `students`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uk_students_email` (`email`),
  ADD UNIQUE KEY `uk_students_id_number` (`id_number`),
  ADD KEY `fk_students_class` (`class_id`);

--
-- Indexes for table `student_registry`
--
ALTER TABLE `student_registry`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `id_number` (`id_number`);

--
-- Indexes for table `submissions`
--
ALTER TABLE `submissions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_submissions_material` (`material_id`),
  ADD KEY `fk_submissions_student` (`student_id`),
  ADD KEY `fk_submissions_graded_by` (`graded_by`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `announcements`
--
ALTER TABLE `announcements`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=16;

--
-- AUTO_INCREMENT for table `attendances`
--
ALTER TABLE `attendances`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=73;

--
-- AUTO_INCREMENT for table `classes`
--
ALTER TABLE `classes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `class_teachers`
--
ALTER TABLE `class_teachers`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=20;

--
-- AUTO_INCREMENT for table `events`
--
ALTER TABLE `events`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- AUTO_INCREMENT for table `grades`
--
ALTER TABLE `grades`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=43;

--
-- AUTO_INCREMENT for table `materials`
--
ALTER TABLE `materials`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `password_resets`
--
ALTER TABLE `password_resets`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `staff`
--
ALTER TABLE `staff`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=21;

--
-- AUTO_INCREMENT for table `staff_registry`
--
ALTER TABLE `staff_registry`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=41;

--
-- AUTO_INCREMENT for table `students`
--
ALTER TABLE `students`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=57;

--
-- AUTO_INCREMENT for table `student_registry`
--
ALTER TABLE `student_registry`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=302;

--
-- AUTO_INCREMENT for table `submissions`
--
ALTER TABLE `submissions`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `announcements`
--
ALTER TABLE `announcements`
  ADD CONSTRAINT `fk_announcements_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_announcements_created_by` FOREIGN KEY (`created_by`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `attendances`
--
ALTER TABLE `attendances`
  ADD CONSTRAINT `fk_attendances_marked_by` FOREIGN KEY (`marked_by`) REFERENCES `staff` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_attendances_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `classes`
--
ALTER TABLE `classes`
  ADD CONSTRAINT `fk_classes_adviser` FOREIGN KEY (`adviser_id`) REFERENCES `staff` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `class_teachers`
--
ALTER TABLE `class_teachers`
  ADD CONSTRAINT `fk_ct_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_ct_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `events`
--
ALTER TABLE `events`
  ADD CONSTRAINT `fk_events_created_by` FOREIGN KEY (`created_by`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `grades`
--
ALTER TABLE `grades`
  ADD CONSTRAINT `fk_grades_created_by` FOREIGN KEY (`created_by`) REFERENCES `staff` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_grades_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `materials`
--
ALTER TABLE `materials`
  ADD CONSTRAINT `fk_materials_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_materials_uploaded_by` FOREIGN KEY (`uploaded_by`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `staff_assigned_classes`
--
ALTER TABLE `staff_assigned_classes`
  ADD CONSTRAINT `fk_sac_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_sac_staff` FOREIGN KEY (`staff_id`) REFERENCES `staff` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `students`
--
ALTER TABLE `students`
  ADD CONSTRAINT `fk_students_class` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `submissions`
--
ALTER TABLE `submissions`
  ADD CONSTRAINT `fk_submissions_graded_by` FOREIGN KEY (`graded_by`) REFERENCES `staff` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_submissions_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_submissions_student` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
