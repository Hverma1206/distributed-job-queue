import { Router } from "express";
import { DeadJobService } from "./dead-job.service";

const router = Router();
const deadJobService = new DeadJobService();

router.get("/", async (_, res) => {
  try {
    const jobs = await deadJobService.listDeadJobs();
    res.json(jobs);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch dead jobs",
    });
  }
});

router.post("/:id/retry", async (req, res) => {
  try {
    const jobId = Number(req.params.id);

    if (Number.isNaN(jobId)) {
      res.status(400).json({ message: "Invalid job id" });
      return;
    }

    const job = await deadJobService.retryDeadJob(jobId);

    if (!job) {
      res.status(404).json({ message: "Dead job not found" });
      return;
    }

    res.json(job);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to retry dead job" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const jobId = Number(req.params.id);

    if (Number.isNaN(jobId)) {
      res.status(400).json({
        message: "Invalid job id",
      });
      return;
    }

    const job = await deadJobService.getDeadJobById(jobId);

    if (!job) {
      res.status(404).json({
        message: "Dead job not found",
      });
      return;
    }

    res.json(job);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch dead job",
    });
  }
});

export default router;
