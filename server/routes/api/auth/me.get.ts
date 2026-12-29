import { defineHandler } from "nitro";
import { currentUser } from "../../../auth";

export default defineHandler((event) => ({ user: currentUser(event) }));
