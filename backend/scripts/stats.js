import dotenv from "dotenv";
import { generatedStats } from "../services/generatedStore.js";

dotenv.config();
console.log(JSON.stringify(generatedStats(), null, 2));
