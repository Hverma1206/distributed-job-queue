import { Router, json } from "express";
import { JobService } from "./job.service";
import { normalizeJobStatus } from "./types";

const router = Router();
const jobService = new JobService();

router.post("/", json(), async (req, res) => {
  try {
    const { type, payload } = req.body;

    const job = await jobService.createJob(type, payload);

    res.status(201).json(job);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to create job",
    });
  }
});

router.get("/", async (_, res) => {
  try {
    const jobs = await jobService.listJobs();
    res.json(jobs);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch jobs",
    });
  }
});

router.get("/status/:status", async (req, res) => {
  try {
    const normalizedStatus = normalizeJobStatus(req.params.status);

    if (!normalizedStatus) {
      res.status(400).json({
        message: "Invalid job status",
      });
      return;
    }

    const jobs = await jobService.listJobsByStatus(normalizedStatus);
    res.json(jobs);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch jobs by status",
    });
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

    const job = await jobService.getJobById(jobId);

    if (!job) {
      res.status(404).json({
        message: "Job not found",
      });
      return;
    }

    res.json(job);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to fetch job",
    });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const jobId = Number(req.params.id);

    if (Number.isNaN(jobId)) {
      res.status(400).json({
        message: "Invalid job id",
      });
      return;
    }

    const deletedJob = await jobService.deleteJobById(jobId);

    if (!deletedJob) {
      res.status(404).json({
        message: "Job not found",
      });
      return;
    }

    res.json(deletedJob);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Failed to delete job",
    });
  }
});

export default router;