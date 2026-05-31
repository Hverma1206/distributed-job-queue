import { Router } from "express";
import { JobService } from "./job.service";

const router = Router();
const jobService = new JobService();

router.post("/", async (req, res) => {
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

export default router;