import { spawn } from "node:child_process";
import { appendFile, readdir, writeFile } from "node:fs/promises";

// const raw_names: string[] = ["Schon Watch"]; // raw names using spaces

const folder = "./demo_assets";
const logs = "C:/Users/Aymen/Desktop/logs.txt";
await writeFile(logs, "", "utf8");

const entries = await readdir(folder, { withFileTypes: true });

const raw_names = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

const toTitleCase = (str: string) => str.toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());

const execute_cmd = (command: string) => {
    const [executer, args] = extract_cmd(command) as [string, string[]];
    return new Promise<boolean | Error>((resolve, reject) => {
        const child = spawn(executer, args, {
            // stdio: "inherit", // include logs
            stdio: "ignore", // disable logs
            cwd: process.cwd(),
            shell: process.platform === "win32",
        });

        child.on("error", resolve);

        child.on("exit", (code) => {
            if (code === 0) resolve(true);
            else resolve(new Error(`Command exited with code ${code}`));
        });
        child.on("close", (code) => {
            if (code === 0) resolve(true);
            else resolve(new Error(`Command exited with code ${code}`));
        });
    });
};

const extract_cmd = (cmd: string): [string, string[]] => {
    const parts = cmd.match(/"[^"]*"|'[^']*'|\S+/g) ?? [];

    // const [executer = "npx", ...args] = parts.map((p) => p.replace(/^["']|["']$/g, ""));
    const [executer = "npx", ...args] = parts;

    return [executer, args];
};

const leads = new Map<string, string>([]);

const names: string[] = raw_names.map((n: string) => toTitleCase(n.replaceAll("-", " ").replaceAll("_", " ")));

for (const name of names) leads.set(name, name.replaceAll("_", "-").replaceAll(" ", "-").toLowerCase());

const part_1_cmds: string[] = [];
const part_2_cmds: string[] = [];

for (const [name, file] of leads) {
    console.log(name + " | " + file);
    part_1_cmds.push(`npx tsx scripts/build-lead-demo.ts "demo_assets/${file}" --name "${name}" --hero 2`);
    part_2_cmds.push(`npx tsx --conditions=react-server scripts/create-demo.ts demos/${file}.json --production`);
}

let index = 1;

console.clear();
console.log("=".repeat(10) + " PART 1 " + "=".repeat(10) + "\n");
for (const cmd of part_1_cmds) {
    console.log(`(${index}/${part_1_cmds.length}) executing command: ${cmd}`);
    const result = await execute_cmd(cmd);

    if (result != true) {
        await appendFile(logs, `❌ (${index}/${part_1_cmds.length}): ${cmd}; Reason: ${result}` + "\n", "utf8");
        console.log(`command ${cmd} returned an error`);
        console.log(result);
    } else await appendFile(logs, `✅ (${index}/${part_1_cmds.length}): ${cmd}` + "\n", "utf8");
    index++;
}

index = 1;
console.log("=".repeat(10) + " PART 2 " + "=".repeat(10));
for (const cmd of part_2_cmds) {
    console.log(`(${index}/${part_2_cmds.length}) executing command: ${cmd}`);
    const result = await execute_cmd(cmd);

    if (result != true) {
        await appendFile(logs, `❌ (${index}/${part_2_cmds.length}): ${cmd}; Reason: ${result}` + "\n", "utf8");
        console.log(`command ${cmd} returned an error`);
        console.log(result);
    } else await appendFile(logs, `✅ (${index}/${part_2_cmds.length}): ${cmd}` + "\n", "utf8");
    index++;
}

await execute_cmd(`notepad ${logs}`);
process.exit(0);
