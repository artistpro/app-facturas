import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;

        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const base64 = buffer.toString("base64");

        const apiKeyHeader = req.headers.get("x-gemini-key");
        const apiKeyEnv = process.env.GEMINI_API_KEY;
        const apiKey = (apiKeyHeader || apiKeyEnv || "").trim();
        // Debugging API Key (security safe)
        if (apiKey.length > 4) {
            console.log(`API Key received: ${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)} (Length: ${apiKey.length})`);
        } else {
            console.log("API Key received is too short!");
        }

        if (!apiKey) {
            return NextResponse.json({
                error: "API Key missing. Please configure it in Settings.",
            }, { status: 500 });
        }

        const genAI = new GoogleGenerativeAI(apiKey);

        const prompt = `
      Extract the following data from this invoice image and return a raw JSON object (no markdown formatting).
      Fields:
      - invoiceNo (Invoice Number)
      - client (Client Name)
      - invoiceDate (Invoice Date - DD/MM/YYYY)
      - dueDate (Due Date / Vencimiento - DD/MM/YYYY)
      - gallonage (Gallonage amount)
      - price (Price per gallon)
      - freight (Flete value)
      - value (Invoice value/Subtotal)
      - total (Total amount)
      
      If a field is not found, use an empty string.
      For dates, if credit, look for "Vence" or "Vencimiento". If cash/contado, it might be same as invoice date.
    `;

        // Extended list of models to try
        // Based on user's available models list: gemini-2.5-flash, gemini-2.0-flash, etc.
        const modelsToTry = [
            "gemini-2.5-flash",
            "gemini-2.0-flash",
            "gemini-2.0-flash-lite",
            "gemini-2.0-flash-exp"
        ];

        let result = null;
        let errors = [];

        // Helper delay function
        const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

        for (const modelName of modelsToTry) {
            try {
                console.log(`Attempting to use model: ${modelName}`);
                const model = genAI.getGenerativeModel({ model: modelName });

                result = await model.generateContent([
                    prompt,
                    {
                        inlineData: {
                            data: base64,
                            mimeType: file.type || "image/jpeg",
                        },
                    },
                ]);

                // If successful, break the loop
                console.log(`Success with model: ${modelName}`);
                break;
            } catch (e: any) {
                console.error(`Failed with model ${modelName}:`, e.message);

                // Keep track of error
                errors.push(`${modelName}: ${e.message}`);

                // If it was a rate limit (429), waiting a bit might help the next model? 
                // Though usually quotas are shared. But let's add a small organic delay.
                await delay(2000);
            }
        }

        if (!result) {
            // Debugging: Try to list available models using raw REST API to see what the user actually has access to
            let modelDebugInfo = "Could not list models";
            try {
                const listResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
                if (listResponse.ok) {
                    const listData = await listResponse.json();
                    const modelNames = listData.models ? listData.models.map((m: any) => m.name.replace('models/', '')) : [];
                    modelDebugInfo = `Available models for this Key: ${modelNames.join(", ")}`;
                } else {
                    modelDebugInfo = `List models failed: ${listResponse.status}`;
                }
            } catch (e: any) {
                modelDebugInfo = `List fetch error: ${e.message}`;
            }

            throw new Error(`All models failed. \n${modelDebugInfo} \n\nDetails: ${errors.join(" | ")}`);
        }

        const responseText = result.response.text();
        console.log("Gemini Response:", responseText);

        // Clean up markdown if any remains
        const cleanJson = responseText.replace(/```json/g, "").replace(/```/g, "").trim();

        let data;
        try {
            data = JSON.parse(cleanJson);
        } catch (e) {
            console.error("JSON Parse Error", e);
            return NextResponse.json({ error: "Failed to parse AI response" }, { status: 500 });
        }

        return NextResponse.json({ data });

    } catch (error: any) {
        console.error("Processing Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
