import { useContext, useEffect, useState } from "react";
import { MyContext } from "./MyContext.jsx";
import {v1 as uuidv1} from "uuid";

function Sidebar() {
    const {allThreads, setAllThreads, currThreadId, setNewChat, setPrompt, setReply, setCurrThreadId, setPrevChats, isSidebarOpen, setIsSidebarOpen} = useContext(MyContext);
    const [isOpen, setIsOpen] = useState(true);

    const getAllThreads = async () => {
        try {
            const response = await fetch("http://localhost:8080/api/thread");
            const res = await response.json();
            const filteredData = res.map(thread => ({threadId: thread.threadId, title: thread.title}));
            //console.log(filteredData);
            setAllThreads(filteredData);
        } catch(err) {
            console.log(err);
        }
    };

    useEffect(() => {
        getAllThreads();
    }, [currThreadId])


    const createNewChat = () => {
        setNewChat(true);
        setPrompt("");
        setReply(null);
        setCurrThreadId(uuidv1());
        setPrevChats([]);
        setIsSidebarOpen(false);
    }

    const changeThread = async (newThreadId) => {
        setCurrThreadId(newThreadId);

        try {
            const response = await fetch(`http://localhost:8080/api/thread/${newThreadId}`);
            const res = await response.json();
            console.log(res);
            setPrevChats(res);
            setNewChat(false);
            setReply(null);
            setIsSidebarOpen(false);
        } catch(err) {
            console.log(err);
        }
    }   

    const deleteThread = async (threadId) => {
        try {
            const response = await fetch(`http://localhost:8080/api/thread/${threadId}`, {method: "DELETE"});
            const res = await response.json();
            console.log(res);

            //updated threads re-render
            setAllThreads(prev => prev.filter(thread => thread.threadId !== threadId));

            if(threadId === currThreadId) {
                createNewChat();
            }

        } catch(err) {
            console.log(err);
        }
    }

    return (
        <>
            <div
                className={`fixed inset-0 z-30 bg-black/40 transition md:hidden ${isSidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
                onClick={() => setIsSidebarOpen(false)}
            />
            <section
                className={`fixed left-0 top-0 z-40 h-screen w-[280px] shrink-0 transform bg-[#1c1c1c] text-slate-200 transition-transform md:static md:h-auto md:translate-x-0 md:bg-transparent ${
                    isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
                }`}
            >
            <div className="flex h-full flex-col bg-[#1c1c1c] text-slate-200">
                <div className="flex items-center gap-3 px-4 pt-4">
                    <button
                        onClick={createNewChat}
                        className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm font-semibold text-white transition hover:bg-white/10"
                    >
                        <span className="flex items-center gap-3">
                            <img src="src/assets/blacklogo.png" alt="gpt logo" className="h-7 w-7 rounded-full bg-white p-1"></img>
                            New chat
                        </span>
                        <span className="text-base"><i className="fa-solid fa-pen-to-square"></i></span>
                    </button>
                    <button
                        className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition hover:bg-white/10 md:hidden"
                        onClick={() => setIsOpen((prev) => !prev)}
                        aria-label="Toggle chat list"
                    >
                        <i className={`fa-solid ${isOpen ? "fa-chevron-up" : "fa-chevron-down"}`}></i>
                    </button>
                </div>

                <div className={`${isOpen ? "mt-4" : "mt-4 hidden"} md:block px-4 pb-4`}>
                    <h3 className="px-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Threads</h3>
                    <ul className="mt-3 space-y-1">
                        {allThreads?.length ? (
                            allThreads.map((thread, idx) => {
                                const isActive = thread.threadId === currThreadId;
                                return (
                                    <li
                                        key={idx}
                                        onClick={() => changeThread(thread.threadId)}
                                        className={`group flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                                            isActive
                                                ? "bg-white/10 text-white"
                                                : "text-slate-300 hover:bg-white/5"
                                        }`}
                                        title={thread.title}
                                    >
                                        <span className="flex-1 truncate">{thread.title || "Untitled thread"}</span>
                                        <button
                                            type="button"
                                            className={`rounded-lg p-1 text-xs transition ${
                                                isActive
                                                    ? "text-white/70 hover:text-white"
                                                    : "text-slate-400 hover:text-slate-200"
                                            } opacity-70 hover:opacity-100`}
                                            onClick={(e) => {
                                                e.stopPropagation(); //stop event bubbling
                                                deleteThread(thread.threadId);
                                            }}
                                            aria-label="Delete thread"
                                        >
                                            <i className="fa-solid fa-trash"></i>
                                        </button>
                                    </li>
                                );
                            })
                        ) : (
                            <li className="rounded-xl border border-dashed border-white/15 px-3 py-4 text-xs text-slate-500">
                                No chats yet. Start a new one.
                            </li>
                        )}
                    </ul>
                </div>

                <div className="mt-auto border-t border-white/10 px-4 py-3 text-xs text-slate-400">
                    By Pranjal Singh &hearts;
                </div>
            </div>
        </section>
        </>
    )
}

export default Sidebar;
