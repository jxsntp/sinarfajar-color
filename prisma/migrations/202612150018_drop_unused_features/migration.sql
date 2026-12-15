-- Drops tables and columns of removed features (2026-12-14/15): POS sales, store alerts,
-- A/B experiments, the AI laboratory, try-ons and the photo catalog. Backed up beforehand.
-- DropForeignKey
ALTER TABLE "PhotoCatalogItem" DROP CONSTRAINT "PhotoCatalogItem_organizationId_storeId_fkey";

-- DropForeignKey
ALTER TABLE "AIModelConfig" DROP CONSTRAINT "AIModelConfig_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "RecommendationRun" DROP CONSTRAINT "RecommendationRun_organizationId_modelConfigId_fkey";

-- DropForeignKey
ALTER TABLE "Experiment" DROP CONSTRAINT "Experiment_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "ExperimentAssignment" DROP CONSTRAINT "ExperimentAssignment_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "ExperimentAssignment" DROP CONSTRAINT "ExperimentAssignment_organizationId_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "ExperimentAssignment" DROP CONSTRAINT "ExperimentAssignment_organizationId_experimentId_fkey";

-- DropForeignKey
ALTER TABLE "TryOn" DROP CONSTRAINT "TryOn_assigneeId_fkey";

-- DropForeignKey
ALTER TABLE "TryOn" DROP CONSTRAINT "TryOn_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "TryOn" DROP CONSTRAINT "TryOn_organizationId_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "TryOn" DROP CONSTRAINT "TryOn_organizationId_productId_fkey";

-- DropForeignKey
ALTER TABLE "Transaction" DROP CONSTRAINT "Transaction_organizationId_storeId_fkey";

-- DropForeignKey
ALTER TABLE "Transaction" DROP CONSTRAINT "Transaction_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "Transaction" DROP CONSTRAINT "Transaction_organizationId_storeId_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "TransactionItem" DROP CONSTRAINT "TransactionItem_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "TransactionItem" DROP CONSTRAINT "TransactionItem_organizationId_transactionId_fkey";

-- DropForeignKey
ALTER TABLE "TransactionItem" DROP CONSTRAINT "TransactionItem_organizationId_productId_fkey";

-- DropForeignKey
ALTER TABLE "OperationalAlert" DROP CONSTRAINT "OperationalAlert_organizationId_storeId_fkey";

-- DropForeignKey
ALTER TABLE "SaleAdjustment" DROP CONSTRAINT "SaleAdjustment_organizationId_transactionId_fkey";

-- DropForeignKey
ALTER TABLE "EvaluationCase" DROP CONSTRAINT "EvaluationCase_organizationId_storeId_fkey";

-- DropForeignKey
ALTER TABLE "EvaluationResult" DROP CONSTRAINT "EvaluationResult_organizationId_caseId_fkey";

-- DropForeignKey
ALTER TABLE "EvaluationResult" DROP CONSTRAINT "EvaluationResult_organizationId_promptId_fkey";

-- AlterTable
ALTER TABLE "RecommendationRun" DROP COLUMN "modelConfigId",
DROP COLUMN "photoCandidateIds",
DROP COLUMN "photoPicks";

-- DropTable
DROP TABLE "PhotoCatalogItem";

-- DropTable
DROP TABLE "AIModelConfig";

-- DropTable
DROP TABLE "Experiment";

-- DropTable
DROP TABLE "ExperimentAssignment";

-- DropTable
DROP TABLE "TryOn";

-- DropTable
DROP TABLE "Transaction";

-- DropTable
DROP TABLE "TransactionItem";

-- DropTable
DROP TABLE "OperationalAlert";

-- DropTable
DROP TABLE "SaleAdjustment";

-- DropTable
DROP TABLE "EvaluationCase";

-- DropTable
DROP TABLE "EvaluationResult";

