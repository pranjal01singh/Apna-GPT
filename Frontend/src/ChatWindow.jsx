import Chat from "./Chat.jsx";
import { MyContext } from "./MyContext.jsx";
import { useContext, useState, useEffect, useRef } from "react";
import {ScaleLoader} from "react-spinners";

function ChatWindow() {
    const {prompt, setPrompt, reply, setReply, currThreadId, setPrevChats, setNewChat, setIsSidebarOpen} = useContext(MyContext);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [countdown, setCountdown] = useState(10);
    const imageInputRef = useRef(null);
    const docInputRef = useRef(null);
    const profileMenuRef = useRef(null);
    const recognitionRef = useRef(null);
    const timeoutRef = useRef(null);
    const countdownRef = useRef(null);

    const getReply = async () => {
        if (!prompt.trim()) return;
        setLoading(true);
        setNewChat(false);

        console.log("message ", prompt, " threadId ", currThreadId);
        const options = {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: prompt,
                threadId: currThreadId
            })
        };

        try {
            const response = await fetch("http://localhost:8080/api/chat", options);
            const res = await response.json();
            console.log(res);
            setReply(res.reply);
        } catch(err) {
            console.log(err);
        }
        setLoading(false);
    }

    //Append new chat to prevChats
    useEffect(() => {
        if(prompt && reply) {
            setPrevChats(prevChats => (
                [...prevChats, {
                    role: "user",
                    content: prompt
                },{
                    role: "assistant",
                    content: reply
                }]
            ));
        }

        setPrompt("");
    }, [reply]);


    const handleProfileClick = () => {
        setIsOpen(!isOpen);
    }

    useEffect(() => {
        if (!isOpen) return;
        const handleOutsideClick = (event) => {
            if (!profileMenuRef.current) return;
            if (!profileMenuRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutsideClick);
        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, [isOpen]);

    const uploadFile = async (file) => {
        if (!file) return;
        const formData = new FormData();
        formData.append("image", file);
        try {
            const response = await fetch("http://localhost:8080/api/upload", {
                method: "POST",
                body: formData,
            });
            const res = await response.json();
            if (!response.ok) {
                throw new Error(res?.error || "Upload failed");
            }

            const userContent = res.kind === "document"
                ? `Uploaded document: [${file.name}](${res.url})`
                : `![${file.name}](${res.url})`;

            setPrevChats(prev => ([
                ...prev,
                { role: "user", content: userContent }
            ]));

            if (res.kind === "document") {
                setLoading(true);
                const analyzeResponse = await fetch("http://localhost:8080/api/analyze", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ filename: res.filename })
                });
                const analyzeRes = await analyzeResponse.json();
                if (analyzeResponse.ok && analyzeRes?.analysis) {
                    setPrevChats(prev => ([
                        ...prev,
                        { role: "assistant", content: analyzeRes.analysis }
                    ]));
                } else {
                    setPrevChats(prev => ([
                        ...prev,
                        { role: "assistant", content: analyzeRes?.error || "Failed to analyze document." }
                    ]));
                }
            }

            if (res.kind === "image") {
                setLoading(true);
                const analyzeResponse = await fetch("http://localhost:8080/api/analyze-image", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ filename: res.filename })
                });
                const analyzeRes = await analyzeResponse.json();
                if (analyzeResponse.ok && analyzeRes?.analysis) {
                    setPrevChats(prev => ([
                        ...prev,
                        { role: "assistant", content: analyzeRes.analysis }
                    ]));
                } else {
                    setPrevChats(prev => ([
                        ...prev,
                        { role: "assistant", content: analyzeRes?.error || "Failed to analyze image." }
                    ]));
                }
            }
            console.log("Uploaded:", res);
        } catch (err) {
            console.log(err);
            setPrevChats(prev => ([
                ...prev,
                { role: "assistant", content: "Upload failed. Please try again." }
            ]));
        } finally {
            setLoading(false);
        }
    };

    const handleImageSelect = (e) => {
        const file = e.target.files?.[0];
        uploadFile(file);
        e.target.value = "";
        setIsUploadOpen(false);
    };

    const handleDocSelect = (e) => {
        const file = e.target.files?.[0];
        uploadFile(file);
        e.target.value = "";
        setIsUploadOpen(false);
    };

    // Initialize speech recognition
    useEffect(() => {
        if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = true;
            recognitionRef.current.interimResults = true;
            recognitionRef.current.lang = 'en-US';

            recognitionRef.current.onstart = () => {
                setIsListening(true);
            };

            recognitionRef.current.onresult = (event) => {
                let finalTranscript = '';
                let interimTranscript = '';

                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const transcript = event.results[i][0].transcript;
                    if (event.results[i].isFinal) {
                        finalTranscript += transcript;
                    } else {
                        interimTranscript += transcript;
                    }
                }

                // Show interim results in real-time
                setPrompt(finalTranscript + interimTranscript);

                // If we have a final result, submit it
                if (finalTranscript) {
                    setTimeout(() => {
                        setPrompt(finalTranscript.trim());
                        getReply();
                    }, 500);
                }
            };

            recognitionRef.current.onend = () => {
                setIsListening(false);
                // Clear the timeout and countdown when recognition ends
                if (timeoutRef.current) {
                    clearTimeout(timeoutRef.current);
                    timeoutRef.current = null;
                }
                if (countdownRef.current) {
                    clearInterval(countdownRef.current);
                    countdownRef.current = null;
                }
            };

            recognitionRef.current.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                setIsListening(false);
                // Clear the timeout and countdown on error
                if (timeoutRef.current) {
                    clearTimeout(timeoutRef.current);
                    timeoutRef.current = null;
                }
                if (countdownRef.current) {
                    clearInterval(countdownRef.current);
                    countdownRef.current = null;
                }
            };
        }
    }, []);

    const startVoiceInput = () => {
        if (recognitionRef.current && !isListening) {
            // Clear any existing timeout and countdown
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
            if (countdownRef.current) {
                clearInterval(countdownRef.current);
            }
            
            setCountdown(10);
            recognitionRef.current.start();
            
            // Start countdown timer
            countdownRef.current = setInterval(() => {
                setCountdown(prev => {
                    if (prev <= 1) {
                        clearInterval(countdownRef.current);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
            
            // Set 10-second timeout to auto-stop
            timeoutRef.current = setTimeout(() => {
                if (isListening) {
                    stopVoiceInput();
                }
            }, 10000);
        }
    };

    const stopVoiceInput = () => {
        if (recognitionRef.current && isListening) {
            recognitionRef.current.stop();
            // Clear the timeout and countdown
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
                timeoutRef.current = null;
            }
            if (countdownRef.current) {
                clearInterval(countdownRef.current);
                countdownRef.current = null;
            }
        }
    };

    return (
        <div className="flex h-full flex-1 overflow-hidden">
            <div className="relative flex h-full w-full flex-col bg-[#212121]">
                <div className="flex items-center justify-between border-b border-white/5 px-6 py-4">
                    <div className="flex items-center gap-3 text-slate-100">
                        <button
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10 md:hidden"
                            onClick={() => setIsSidebarOpen(true)}
                            aria-label="Open sidebar"
                        >
                            <i className="fa-solid fa-bars"></i>
                        </button>
                        <span className="text-base font-semibold tracking-tight">ApnaGPT</span>
                        <i className="fa-solid fa-chevron-down text-[10px] text-slate-400"></i>
                    </div>
                    <div className="relative flex items-center gap-3" ref={profileMenuRef}>
                        <button
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10"
                            onClick={handleProfileClick}
                            aria-label="Open profile menu"
                        >
                            <i className="fa-solid fa-user"></i>
                        </button>
                    </div>
                </div>
                {
                    isOpen && 
                    <div className="absolute right-5 top-16 z-20 w-48 rounded-xl border border-white/10 bg-[#1f1f1f] p-2 text-sm text-slate-200 shadow-lg">
                        <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-white/10">
                            <i className="fa-solid fa-gear text-xs"></i> Settings
                        </button>
                        <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-white/10">
                            <i className="fa-solid fa-cloud-arrow-up text-xs"></i> Upgrade plan
                        </button>
                        <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-white/10">
                            <i className="fa-solid fa-arrow-right-from-bracket text-xs"></i> Log out
                        </button>
                    </div>
                }
                <div className="flex-1 min-h-0 overflow-y-auto px-4 py-10 md:px-8">
                    <Chat />
                    <div className="mt-6 flex justify-center">
                        <ScaleLoader color="#6ee7b7" loading={loading} height={18} margin={2} />
                    </div>
                </div>
                
                <div className="sticky bottom-0 z-10 border-t border-white/10 bg-[#212121] px-4 py-4 md:px-8">
                    <div className="mx-auto flex w-full max-w-3xl items-center gap-3 rounded-2xl border border-white/10 bg-[#2a2a2a] px-4 py-3 shadow-sm">
                        <div className="relative">
                            <button
                                className="text-slate-300 transition hover:text-white"
                                aria-label="Add attachment"
                                onClick={() => setIsUploadOpen((prev) => !prev)}
                            >
                                <i className="fa-solid fa-plus"></i>
                            </button>
                            {isUploadOpen && (
                                <div className="absolute bottom-12 left-0 z-20 w-44 rounded-xl border border-white/10 bg-[#1f1f1f] p-2 text-sm text-slate-200 shadow-lg">
                                    <button
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-white/10"
                                        onClick={() => imageInputRef.current?.click()}
                                    >
                                        <i className="fa-regular fa-image text-xs"></i> Upload image
                                    </button>
                                    <button
                                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-white/10"
                                        onClick={() => docInputRef.current?.click()}
                                    >
                                        <i className="fa-regular fa-file-lines text-xs"></i> Upload document
                                    </button>
                                </div>
                            )}
                            <input
                                ref={imageInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleImageSelect}
                            />
                            <input
                                ref={docInputRef}
                                type="file"
                                accept=".pdf,.doc,.docx,.txt"
                                className="hidden"
                                onChange={handleDocSelect}
                            />
                        </div>
                        <input
                            placeholder={isListening ? "Listening..." : "Ask anything"}
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter'? getReply() : ''}
                            className="w-full flex-1 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-400 md:text-base"
                        />
                        <button
                            id="submit"
                            onClick={getReply}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-slate-100 transition hover:bg-white/20"
                            aria-label="Send message"
                        >
                            <i className="fa-solid fa-arrow-up"></i>
                        </button>
                        <button
                            onClick={isListening ? stopVoiceInput : startVoiceInput}
                            className={`transition ${isListening ? 'text-red-400 hover:text-red-300' : 'text-slate-300 hover:text-white'}`}
                            aria-label={isListening ? "Stop voice input" : "Start voice input"}
                        >
                            <i className={`fa-solid ${isListening ? 'fa-stop' : 'fa-microphone'}`}></i>
                        </button>
                    </div>
                    {isListening && (
                        <div className="mx-auto mt-2 flex w-full max-w-3xl items-center justify-center">
                            <div className="flex items-center gap-2 rounded-lg bg-red-500/20 px-3 py-1 text-sm text-red-400">
                                <div className="h-2 w-2 animate-pulse rounded-full bg-red-400"></div>
                                Listening... Speak now ({countdown}s remaining)
                            </div>
                        </div>
                    )}
                    <p className="mt-3 text-xs text-slate-500">
                        ApnaGPT can make mistakes. Check important info. See Cookie Preferences.
                    </p>
                </div>
            </div>
        </div>
    )
}

export default ChatWindow;
