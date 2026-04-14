import React, { useContext, useState, useEffect, useRef } from "react";
import { MyContext } from "./MyContext";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import "highlight.js/styles/github-dark.css";

function Chat() {
    const {newChat, prevChats, reply, currThreadId, setPrevChats, setReply, setNewChat} = useContext(MyContext);
    const [latestReply, setLatestReply] = useState(null);
    const [editingIndex, setEditingIndex] = useState(null);
    const [editDraft, setEditDraft] = useState("");
    const [isEditing, setIsEditing] = useState(false);
    const endRef = useRef(null);

    useEffect(() => {
        if(reply === null) {
            setLatestReply(null); //prevchat load
            return;
        }
        if(!prevChats?.length) return;
        const content = reply.split(" "); //individual words
        let idx = 0;
        const interval = setInterval(() => {
            setLatestReply(content.slice(0, idx+1).join(" "));
            idx++;
            if(idx >= content.length) clearInterval(interval);
        }, 30);
        return () => clearInterval(interval);
    }, [prevChats, reply])

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, [prevChats, latestReply]);

    const startEdit = (idx, content) => {
        setEditingIndex(idx);
        setEditDraft(content);
    };

    const cancelEdit = () => {
        setEditingIndex(null);
        setEditDraft("");
        setIsEditing(false);
    };

    const saveEdit = async () => {
        if (editingIndex === null) return;
        const trimmed = editDraft.trim();
        if (!trimmed) return;
        try {
            setIsEditing(true);
            const response = await fetch("http://localhost:8080/api/chat/edit", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    threadId: currThreadId,
                    messageIndex: editingIndex,
                    message: trimmed
                })
            });
            const res = await response.json();
            if (!response.ok) {
                throw new Error(res?.error || "Edit failed");
            }
            setPrevChats(res.messages || []);
            setReply(null);
            setNewChat(false);
            cancelEdit();
        } catch (err) {
            console.log(err);
        } finally {
            setIsEditing(false);
        }
    };
    return (
        <div className="flex flex-col gap-6">
            {newChat && (
                <div className="mx-auto max-w-2xl text-center">
                    <h1 className="mt-24 text-3xl font-semibold text-slate-100 md:mt-28 md:text-4xl">What&apos;s on your mind today?</h1>
                </div>
            )}
            <div className="space-y-4">
                {
                    prevChats?.slice(0, -1).map((chat, idx) => {
                        const isUser = chat.role === "user";
                        return (
                            <div className={`flex ${isUser ? "justify-end" : "justify-start"}`} key={idx}>
                                <div className="group relative max-w-[88%] md:max-w-[72%]">
                                    <div
                                        className={`relative rounded-2xl px-4 py-3 text-sm shadow-sm md:text-base ${
                                            isUser
                                                ? "bg-emerald-500 text-white"
                                                : "bg-[#2a2a2a] text-slate-100 ring-1 ring-white/10"
                                        }`}
                                    >
                                        {editingIndex === idx && isUser ? (
                                            <div className="space-y-3">
                                                <textarea
                                                    className="w-full rounded-xl bg-black/20 px-3 py-2 text-sm text-white outline-none md:text-base"
                                                    rows={4}
                                                    value={editDraft}
                                                    onChange={(e) => setEditDraft(e.target.value)}
                                                />
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        className="rounded-lg bg-white/15 px-3 py-1 text-xs text-white transition hover:bg-white/25 md:text-sm"
                                                        onClick={saveEdit}
                                                        disabled={isEditing}
                                                    >
                                                        Save
                                                    </button>
                                                    <button
                                                        className="rounded-lg bg-white/10 px-3 py-1 text-xs text-white/80 transition hover:bg-white/20 md:text-sm"
                                                        onClick={cancelEdit}
                                                        disabled={isEditing}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="markdown">
                                                <ReactMarkdown rehypePlugins={[rehypeHighlight]}>{chat.content}</ReactMarkdown>
                                            </div>
                                        )}
                                        {isUser && editingIndex !== idx && (
                                            <button
                                                className="absolute right-2 top-2 opacity-0 pointer-events-none rounded-full bg-black/20 p-2 text-xs text-white/90 transition group-hover:opacity-100 group-hover:pointer-events-auto"
                                                onClick={() => startEdit(idx, chat.content)}
                                                aria-label="Edit message"
                                                title="Edit"
                                            >
                                                <i className="fa-solid fa-pen"></i>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                }

                {
                    prevChats.length > 0  && (
                        <>
                            {
                                latestReply === null ? (
                                    <div className="flex justify-start" key={"non-typing"} >
                                        <div className="markdown max-w-[88%] rounded-2xl bg-[#2a2a2a] px-4 py-3 text-sm text-slate-100 shadow-sm ring-1 ring-white/10 md:max-w-[72%] md:text-base">
                                            <ReactMarkdown rehypePlugins={[rehypeHighlight]}>{prevChats[prevChats.length-1].content}</ReactMarkdown>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex justify-start" key={"typing"} >
                                        <div className="markdown max-w-[88%] rounded-2xl bg-[#2a2a2a] px-4 py-3 text-sm text-slate-100 shadow-sm ring-1 ring-white/10 md:max-w-[72%] md:text-base">
                                            <ReactMarkdown rehypePlugins={[rehypeHighlight]}>{latestReply}</ReactMarkdown>
                                        </div>
                                    </div>
                                )
                            }
                        </>
                    )
                }
            </div>
            <div ref={endRef} />
        </div>
    )
}

export default Chat;
