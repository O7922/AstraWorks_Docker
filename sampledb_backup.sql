-- MySQL dump 10.13  Distrib 8.0.46, for Linux (x86_64)
--
-- Host: localhost    Database: sampledb
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `sampledb`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `sampledb` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `sampledb`;

--
-- Table structure for table `place_node_link`
--

DROP TABLE IF EXISTS `place_node_link`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `place_node_link` (
  `place_id` int NOT NULL,
  `node_id` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_major` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`place_id`,`node_id`),
  KEY `idx_place_node_link_node_id` (`node_id`),
  CONSTRAINT `place_node_link_ibfk_1` FOREIGN KEY (`place_id`) REFERENCES `places` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `place_node_link`
--

LOCK TABLES `place_node_link` WRITE;
/*!40000 ALTER TABLE `place_node_link` DISABLE KEYS */;
INSERT INTO `place_node_link` VALUES (1,'n3',0),(2,'n4',0),(3,'n5',0),(4,'n6',0),(4,'n7',0);
/*!40000 ALTER TABLE `place_node_link` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `places`
--

DROP TABLE IF EXISTS `places`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `places` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `places`
--

LOCK TABLES `places` WRITE;
/*!40000 ALTER TABLE `places` DISABLE KEYS */;
INSERT INTO `places` VALUES (1,'301教室'),(2,'302教室'),(3,'303教室'),(4,'迫真空手部');
/*!40000 ALTER TABLE `places` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `route_nodes`
--

DROP TABLE IF EXISTS `route_nodes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `route_nodes` (
  `id` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `x` double NOT NULL,
  `y` double NOT NULL,
  `z` double NOT NULL,
  `peers` json NOT NULL DEFAULT (json_array()),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `route_nodes`
--

LOCK TABLES `route_nodes` WRITE;
/*!40000 ALTER TABLE `route_nodes` DISABLE KEYS */;
INSERT INTO `route_nodes` VALUES ('n1',0,0,0,'[{\"id\": \"n2\", \"dist\": 5}]'),('n2',5,0,0,'[{\"id\": \"n1\", \"dist\": 5}, {\"id\": \"n3\", \"dist\": 5}, {\"id\": \"n4\", \"dist\": 5}]'),('n3',10,0,0,'[{\"id\": \"n2\", \"dist\": 5}]'),('n4',5,0,5,'[{\"id\": \"n2\", \"dist\": 5}, {\"id\": \"n5\", \"dist\": 5}, {\"id\": \"n6\", \"dist\": 5}]'),('n5',10,0,5,'[{\"id\": \"n4\", \"dist\": 5}]'),('n6',5,0,10,'[{\"id\": \"n4\", \"dist\": 5}, {\"id\": \"n7\", \"dist\": 3}]'),('n7',8,0,10,'[{\"id\": \"n6\", \"dist\": 3}]');
/*!40000 ALTER TABLE `route_nodes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'イキスギ'),(2,'田中'),(3,'佐藤'),(4,'鈴木');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'sampledb'
--

--
-- Dumping routines for database 'sampledb'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-09  7:14:00
