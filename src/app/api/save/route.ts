import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const scriptUrl = body.scriptUrl || process.env.APPS_SCRIPT_URL;
        console.log(`Using Apps Script URL: ${scriptUrl}`);

        if (!scriptUrl) {
            return NextResponse.json({ error: "Apps Script URL missing. Please configure it in Settings." }, { status: 500 });
        }

        // Apps Script Web App URL
        const response = await fetch(scriptUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body.data || body),
            // Important for Apps Script redirects
            redirect: "follow"
        });

        let result;
        const text = await response.text();

        try {
            result = JSON.parse(text);
        } catch (e) {
            console.error("Failed to parse JSON response:", text);
            // Check for common HTML errors
            if (text.includes("<!DOCTYPE html>")) {
                if (text.includes("Script function not found")) {
                    throw new Error("Script Error: doGet/doPost not found. Did you save the script code?");
                }
                if (text.includes("Google Accounts")) {
                    throw new Error("Auth Error: Google is asking for login. Script is not public.");
                }
                throw new Error("Google returned HTML instead of JSON. Check script deployment.");
            }
            throw new Error(`Invalid JSON response from Google: ${text.substring(0, 100)}...`);
        }

        if (!response.ok) {
            throw new Error(`Apps Script responded with ${response.status}`);
        }

        return NextResponse.json({ success: true, result });
    } catch (error: any) {
        console.error("Save Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
