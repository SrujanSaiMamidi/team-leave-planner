import { defineHandler } from "nitro";
import { currentUser } from "../../../auth";

export default defineHandler(async (event) => ({ user: await currentUser(event) }));
