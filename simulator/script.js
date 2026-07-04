// Mock Database Records (Physical File Data)
let mockDatabase = {
    "10001": { id: "10001", name: "Sarah Connor", balance: 12500.50 },
    "10002": { id: "10002", name: "John Connor", balance: 250.75 },
    "10003": { id: "10003", name: "Miles Dyson", balance: 1050450.00 },
    "10004": { id: "10004", name: "Marcus Wright", balance: 0.00 },
    "10005": { id: "10005", name: "Ellen Ripley", balance: 84320.15 }
};

// Application State
let termState = "COMMAND_ENTRY"; // "POWER_OFF", "BOOT_IPL", "COMMAND_ENTRY", "RUNNING_APP", "SIGN_OFF"
let compileSteps = { db: false, ui: false, cobol: false };
let currentInputBuffer = "";
let audioCtx = null;
let humNode = null;

// Source Code Templates
const sourceCodes = {
    pf: `     A* ============================================================= *
     A* PROJECT: AS/400 COBOL BANKING DEMO                            *
     A* FILE   : CUSTPF (PHYSICAL FILE)                              *
     A* DESCRIPTION: DATABASE RECORD DEF FOR CUSTOMER DETAILS        *
     A* ============================================================= *
     A          R CUSTREC                   TEXT('Customer Record Format')
     A            CUSTID         5S 0       TEXT('Customer ID Key')
     A            CUSTNAME      25A         TEXT('Customer Name')
     A            BALANCE       10S 2       TEXT('Account Balance')
     A          K CUSTID`,
     
    dspf: `     A* ============================================================= *
     A* PROJECT: AS/400 COBOL BANKING DEMO                            *
     A* FILE   : BANKFM (DISPLAY FILE)                               *
     A* DESCRIPTION: DDS FOR 5250 GREEN SCREEN UI LAYOUT             *
     A* ============================================================= *
     A                                      DSPSIZ(24 80 *DS3)
     A                                      CA03(03 'Exit Program')
     A                                      CF06(06 'Add Customer')
     A          R MENU
     A                                  1 25'CUSTOMER BALANCE LOOKUP DEMO'
     A                                      DSPATR(HI)
     A                                  1 72DATE
     A                                  3  8'Enter a 5-digit Customer ID to search records:'
     A                                  5  8'Customer ID . . . :'
     A            CUSTID         5S 0B  5 28
     A                                      DSPATR(UL)
     A                                  7  8'Customer Name . . :'
     A            CUSTNAME      25A  O  7 28
     A                                  9  8'Account Balance . :'
     A            BALANCE       10S 2O  9 28
     A                                      EDTCDE(J)
     A                                 11  8'Transaction (D/W) . :'
     A            TXTYPE         1A  B 11 28
     A                                      DSPATR(UL)
     A                                 13  8'Amount . . . . . . . :'
     A            TXAMT          9S 2B 13 28
     A                                      DSPATR(UL)
     A                                 23  8'F3=Exit Screen   F6=Add Customer'
     A            ERRMSG        70A  O 24  8
     A  99                                  DSPATR(HI)
     A*
     A          R ADDREC
     A                                      CA12(12 'Cancel')
     A                                  1 25'NEW CUSTOMER REGISTRATION'
     A                                      DSPATR(HI)
     A                                  1 72DATE
     A                                  3  8'Enter details below to create a new customer account:'
     A                                  6  8'Customer ID . . . :'
     A            NEWID          5S 0B  6 28
     A                                      DSPATR(UL)
     A                                  8  8'Customer Name . . :'
     A            NEWNAME       25A  B  8 28
     A                                      DSPATR(UL)
     A                                 10  8'Opening Balance . :'
     A            NEWBAL        10S 2B 10 28
     A                                      DSPATR(UL)
     A                                 23  8'F12=Cancel (Return to Menu)'
     A            ADDMSG        70A  O 24  8
     A  97                                  DSPATR(HI)`,

    cbl: `       IDENTIFICATION DIVISION.
       PROGRAM-ID. BANKAPP.
       AUTHOR. ANTIGRAVITY.
      * ============================================================= *
      * PROJECT: AS/400 COBOL BANKING DEMO                            *
      * FILE   : BANKAPP (ILE COBOL PROGRAM)                         *
      * DESCRIPTION: HANDLES DATABASE QUERY AND UI WORKSTATION CYCLE  *
      * ============================================================= *

       ENVIRONMENT DIVISION.
       CONFIGURATION SECTION.
       SOURCE-COMPUTER. IBM-ISERIES.
       OBJECT-COMPUTER. IBM-ISERIES.

       INPUT-OUTPUT SECTION.
       FILE-CONTROL.
           SELECT CUSTPF ASSIGN TO DATABASE-CUSTPF
               ORGANIZATION IS INDEXED
               ACCESS MODE IS RANDOM
               RECORD KEY IS EXTERNALLY-DESCRIBED-KEY
               FILE STATUS IS DB-STATUS.

           SELECT BANKFM ASSIGN TO WORKSTATION-BANKFM
               ORGANIZATION IS TRANSACTION
               ACCESS MODE IS TRANSACTION
               FILE STATUS IS FM-STATUS
               INDICATORS ARE FM-INDICATORS.

       DATA DIVISION.
       FILE SECTION.
       FD  CUSTPF.
       01  CUST-REC.
           COPY DDS-CUSTREC OF CUSTPF.

       FD  BANKFM.
       01  FM-REC.
           COPY DDS-ALL-FORMATS OF BANKFM.

       WORKING-STORAGE SECTION.
       01  DB-STATUS             PIC X(2).
       01  FM-STATUS             PIC X(2).

       01  FM-INDICATORS.
           05  IN-EXIT-F3        PIC 1 INDIC 3.
           05  IN-ADD-REC        PIC 1 INDIC 6.
           05  IN-CANCEL-ADD     PIC 1 INDIC 12.
           05  IN-ADD-ERR        PIC 1 INDIC 97.
           05  IN-ERR-HI         PIC 1 INDIC 99.

       PROCEDURE DIVISION.
       MAIN-LOGIC SECTION.
       000-START.
           OPEN I-O CUSTPF.
           OPEN I-O BANKFM.
           PERFORM 100-INIT-UI.
           PERFORM 200-PROCESS-SCREEN UNTIL IN-EXIT-F3 = B"1".
           CLOSE CUSTPF.
           CLOSE BANKFM.
           GOBACK.

        100-INIT-UI.
      *    INITIALIZE SCREEN FIELD VALUES AND INDICATORS
            MOVE SPACES TO CUSTNAME OF MENUI.
            MOVE ZEROES TO BALANCE OF MENUI.
            MOVE SPACES TO TXTYPE OF MENUI.
            MOVE ZEROES TO TXAMT OF MENUI.
            MOVE SPACES TO ERRMSG OF MENUI.
            MOVE B"0" TO IN-EXIT-F3.
            MOVE B"0" TO IN-ADD-REC.
            MOVE B"0" TO IN-CANCEL-ADD.
            MOVE B"0" TO IN-ADD-ERR.
            MOVE B"0" TO IN-ERR-HI.

       200-PROCESS-SCREEN.
      *    WRITE THE CURRENT BUFFER STATE TO THE SCREEN AND AWAIT ENTER/F3
            WRITE SUBFILE-OR-RECORD MENU-FORMAT.
            READ BANKFM.
            IF IN-EXIT-F3 = B"1"
                EXIT PERFORM.
            IF IN-ADD-REC = B"1"
                PERFORM 300-ADD-CUSTOMER-SCREEN UNTIL IN-CANCEL-ADD = B"1"
                MOVE B"0" TO IN-ADD-REC
                MOVE B"0" TO IN-CANCEL-ADD
                PERFORM 100-INIT-UI
                EXIT PERFORM
            END-IF.

      *     (REST OF LOOKUP AND TRANSACTION LOGIC)
      *     ALWAYS CLEAR TRANSACTION INPUTS
            MOVE SPACES TO TXTYPE OF MENUI.
            MOVE ZEROES TO TXAMT OF MENUI.

       300-ADD-CUSTOMER-SCREEN.
      *    WRITE THE NEW CUSTOMER REGISTRATION FORM AND PROCESS SUBMISSION
            WRITE SUBFILE-OR-RECORD ADDREC-FORMAT.
            READ BANKFM.
            IF IN-CANCEL-ADD = B"1"
                EXIT PERFORM.

            MOVE SPACES TO ADDMSG OF ADDRECI.
            MOVE B"0" TO IN-ADD-ERR.

            IF NEWID OF ADDRECI = ZERO
                MOVE "Customer ID cannot be zero!" TO ADDMSG OF ADDRECI
                MOVE B"1" TO IN-ADD-ERR
            ELSE
                MOVE NEWID OF ADDRECI TO CUSTID OF CUSTREC
                READ CUSTPF KEY IS CUSTID
                IF DB-STATUS = "00"
                    MOVE "Customer ID already exists!" TO ADDMSG OF ADDRECI
                    MOVE B"1" TO IN-ADD-ERR
                ELSE
                    IF NEWNAME OF ADDRECI = SPACES OR = LOW-VALUES
                        MOVE "Customer Name cannot be empty!"
                          TO ADDMSG OF ADDRECI
                        MOVE B"1" TO IN-ADD-ERR
                    ELSE
                        MOVE NEWID OF ADDRECI TO CUSTID OF CUSTREC
                        MOVE NEWNAME OF ADDRECI TO CUSTNAME OF CUSTREC
                        MOVE NEWBAL OF ADDRECI TO BALANCE OF CUSTREC
                        WRITE CUST-REC
                        IF DB-STATUS = "00"
                            MOVE "Customer registered successfully!"
                              TO ADDMSG OF ADDRECI
                            MOVE B"1" TO IN-ADD-ERR
                            MOVE ZEROES TO NEWID OF ADDRECI
                            MOVE SPACES TO NEWNAME OF ADDRECI
                            MOVE ZEROES TO NEWBAL OF ADDRECI
                        ELSE
                            MOVE "Database write error!" TO ADDMSG OF ADDRECI
                            MOVE B"1" TO IN-ADD-ERR
                        END-IF
                    END-IF
                END-IF
            END-IF.`
};

// Web Audio API Synthesizer
function initAudio() {
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            startHum();
        }
    } catch (e) {
        console.warn("AudioContext initialization failed", e);
    }
}

function startHum() {
    if (!document.getElementById("sound-toggle").checked) return;
    if (humNode || !audioCtx) return;
    
    try {
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(60, audioCtx.currentTime); // Low AC Hum
        
        let filter = audioCtx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(80, audioCtx.currentTime);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        
        gain.gain.setValueAtTime(0.012, audioCtx.currentTime);
        osc.start();
        
        humNode = { osc, gain };
    } catch (e) {
        console.warn("Failed to start terminal hum", e);
    }
}

function stopHum() {
    if (humNode) {
        try {
            humNode.osc.stop();
        } catch (e) {}
        humNode = null;
    }
}

function playKeyClick() {
    if (!document.getElementById("sound-toggle").checked) return;
    try {
        initAudio();
        if (!audioCtx) return;
        if (audioCtx.state === "suspended") audioCtx.resume();
        
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = "triangle";
        osc.frequency.setValueAtTime(160, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(70, audioCtx.currentTime + 0.04);
        
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    } catch (e) {
        console.warn("Error playing key click", e);
    }
}

function playEnterClunk() {
    if (!document.getElementById("sound-toggle").checked) return;
    try {
        initAudio();
        if (!audioCtx) return;
        if (audioCtx.state === "suspended") audioCtx.resume();
        
        let osc1 = audioCtx.createOscillator();
        let osc2 = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc1.type = "sine";
        osc1.frequency.setValueAtTime(110, audioCtx.currentTime);
        osc1.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.08);
        
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(80, audioCtx.currentTime);
        osc2.frequency.exponentialRampToValueAtTime(20, audioCtx.currentTime + 0.08);
        
        gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
        
        osc1.start();
        osc2.start();
        osc1.stop(audioCtx.currentTime + 0.11);
        osc2.stop(audioCtx.currentTime + 0.11);
    } catch (e) {
        console.warn("Error playing enter sound", e);
    }
}

function playBeep() {
    if (!document.getElementById("sound-toggle").checked) return;
    try {
        initAudio();
        if (!audioCtx) return;
        if (audioCtx.state === "suspended") audioCtx.resume();
        
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = "sine";
        osc.frequency.setValueAtTime(450, audioCtx.currentTime); // Standard 5250 pitch
        
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime + 0.18);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.22);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.23);
    } catch (e) {
        console.warn("Error playing beep sound", e);
    }
}

function playChime() {
    if (!document.getElementById("sound-toggle").checked) return;
    try {
        initAudio();
        if (!audioCtx) return;
        if (audioCtx.state === "suspended") audioCtx.resume();
        
        let osc1 = audioCtx.createOscillator();
        let osc2 = audioCtx.createOscillator();
        let gain1 = audioCtx.createGain();
        let gain2 = audioCtx.createGain();
        
        osc1.connect(gain1);
        gain1.connect(audioCtx.destination);
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        
        osc1.type = "sine";
        osc1.frequency.setValueAtTime(880, audioCtx.currentTime); // high A
        gain1.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain1.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
        
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(1320, audioCtx.currentTime + 0.05); // high E
        gain2.gain.setValueAtTime(0.15, audioCtx.currentTime + 0.05);
        gain2.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.45);
        
        osc1.start();
        osc1.stop(audioCtx.currentTime + 0.31);
        osc2.start(audioCtx.currentTime + 0.05);
        osc2.stop(audioCtx.currentTime + 0.5);
    } catch (e) {
        console.warn("Error playing chime sound", e);
    }
}

// Format Numbers as Currency
function formatCurrency(val) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

// Database Manager Logic (CRUD)
function renderDBTable() {
    const tbody = document.querySelector("#db-records-table tbody");
    tbody.innerHTML = "";
    
    Object.values(mockDatabase).forEach(record => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${record.id}</td>
            <td>${record.name}</td>
            <td>${formatCurrency(record.balance)}</td>
            <td>
                <button class="btn-delete" data-id="${record.id}" title="Remove Record">🗑️</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Wire delete buttons
    document.querySelectorAll(".btn-delete").forEach(btn => {
        btn.addEventListener("click", (e) => {
            const id = e.target.getAttribute("data-id");
            delete mockDatabase[id];
            renderDBTable();
            playKeyClick();
            
            // If running and viewing deleted record, clear screen outputs
            if (termState === "RUNNING_APP") {
                const inputVal = document.getElementById("cust-id-input").value;
                if (inputVal === id) {
                    executeLookup(id);
                }
            }
        });
    });
}

// Tab Switching Logic
function initTabs() {
    document.querySelectorAll(".tab-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
            document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
            
            btn.classList.add("active");
            const tabId = btn.getAttribute("data-tab");
            document.getElementById(tabId).classList.add("active");
            playKeyClick();
        });
    });

    // Source Code Viewer Buttons
    document.querySelectorAll(".src-file-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".src-file-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            const fileType = btn.getAttribute("data-file");
            document.getElementById("code-content-area").textContent = sourceCodes[fileType];
            playKeyClick();
        });
    });

    // Load initial source code tab content
    document.getElementById("code-content-area").textContent = sourceCodes.pf;
}

// Compile Console Simulation Logging
function logConsole(message, isCmd = false) {
    const consoleElem = document.getElementById("compile-console");
    const formatted = isCmd ? `\n> ${message}` : `  ${message}`;
    consoleElem.textContent += formatted;
    consoleElem.scrollTop = consoleElem.scrollHeight;
}

// DevOps Compilation Sequencer
function initCompiles() {
    const btnDb = document.getElementById("btn-compile-db");
    const btnUi = document.getElementById("btn-compile-ui");
    const btnCobol = document.getElementById("btn-compile-cobol");
    
    const cardDb = document.getElementById("step-a-card");
    const cardUi = document.getElementById("step-b-card");
    const cardCobol = document.getElementById("step-c-card");

    btnDb.addEventListener("click", () => {
        playKeyClick();
        btnDb.disabled = true;
        cardDb.classList.add("active");
        logConsole("CRTPF FILE(MYLIB/CUSTPF) SRCSTMF('qddssrc/custpf.pf')", true);
        logConsole("Analyzing Physical File DDS definitions...");
        
        setTimeout(() => {
            logConsole("Creating record format CUSTREC...");
            logConsole("Key field CUSTID bound successfully.");
            logConsole("Physical File CUSTPF created in library MYLIB.");
            logConsole("SUCCESS: Compile complete.");
            
            compileSteps.db = true;
            cardDb.classList.remove("active");
            cardDb.classList.add("success");
            btnUi.disabled = false;
            playEnterClunk();
        }, 1200);
    });

    btnUi.addEventListener("click", () => {
        playKeyClick();
        btnUi.disabled = true;
        cardUi.classList.add("active");
        logConsole("CRTDSPF FILE(MYLIB/BANKFM) SRCSTMF('qddssrc/bankfm.dspf')", true);
        logConsole("Parsing Display File DDS markup...");
        
        setTimeout(() => {
            logConsole("Parsing screen matrix (24 rows x 80 columns)...");
            logConsole("Mapping Record Format: MENU");
            logConsole("Binding CA03 exit key to indicator 03.");
            logConsole("Display File BANKFM generated successfully.");
            logConsole("SUCCESS: Compile complete.");
            
            compileSteps.ui = true;
            cardUi.classList.remove("active");
            cardUi.classList.add("success");
            btnCobol.disabled = false;
            playEnterClunk();
        }, 1200);
    });

    btnCobol.addEventListener("click", () => {
        playKeyClick();
        btnCobol.disabled = true;
        cardCobol.classList.add("active");
        logConsole("CRTBNDCBL PGM(MYLIB/BANKAPP) SRCSTMF('qcblsrc/bankapp.cbl')", true);
        logConsole("Invoking ILE COBOL compiler phase...");
        
        setTimeout(() => {
            logConsole("Processing divisions...");
            logConsole("DDS Copy Statement: Copying DDS-CUSTREC definitions...");
            logConsole("DDS Copy Statement: Copying DDS-ALL-FORMATS definitions...");
            logConsole("Synthesizing object program BANKAPP...");
            logConsole("Binding program objects. Program successfully bound.");
            logConsole("SUCCESS: Compile complete. Ready to run!");
            
            compileSteps.cobol = true;
            cardCobol.classList.remove("active");
            cardCobol.classList.add("success");
            playEnterClunk();
            
            // If workstation boot is awaiting compile, notify
            if (termState === "COMMAND_ENTRY") {
                renderScreen();
            }
        }, 1500);
    });

    document.getElementById("btn-clear-logs").addEventListener("click", () => {
        document.getElementById("compile-console").textContent = "> Console cleared.";
        playKeyClick();
    });
}

// 5250 Terminal UI Rendering Loop
function renderScreen() {
    const screen = document.getElementById("terminal-content");
    const dateStr = new Date().toISOString().substring(0, 10);
    const dateElem = document.getElementById("term-date");
    if (dateElem) {
        dateElem.textContent = dateStr;
    }
    
    if (termState === "BOOT_IPL") {
        screen.innerHTML = `
            <div class="terminal-row" style="margin-top: 5rem; text-align: center; width: 100%;">
                <span class="col-left" style="text-align: center;">IPL IN PROGRESS - SYSTEM INITIALIZING</span>
            </div>
            <div class="terminal-row" style="margin-top: 1rem; text-align: center; width: 100%; color: var(--crt-green-dim);">
                <span class="col-left" style="text-align: center;" id="ipl-loader">|</span>
            </div>
        `;
        
        // Loader animation
        let chars = ["|", "/", "-", "\\"];
        let idx = 0;
        let loaderTimer = setInterval(() => {
            const l = document.getElementById("ipl-loader");
            if (l) {
                l.textContent = chars[idx % 4];
                idx++;
            } else {
                clearInterval(loaderTimer);
            }
        }, 150);
        return;
    }

    if (termState === "COMMAND_ENTRY") {
        screen.innerHTML = `
            <div class="terminal-row row-header">
                <span class="col-left">Member Command Entry</span>
                <span class="col-right">MYSYSTEM</span>
            </div>
            <div class="terminal-row row-sub">
                <span class="col-right">SYS01</span>
            </div>
            
            <div class="terminal-row margin-y-2">
                <span class="text-green">Ready to execute commands. Compile scripts on dashboard.</span>
            </div>
            
            <div class="terminal-row input-line">
                <span class="text-green">Command . . . .</span>
                <span class="input-container">
                    <input type="text" id="cmd-input" maxlength="50" autofocus autocomplete="off" placeholder="CALL PGM(BANKAPP)">
                    <span class="custom-cursor"></span>
                </span>
            </div>
            
            <div class="terminal-row" style="margin-top: 2rem; font-size: 1.15rem; color: var(--crt-green-dim);">
                <span>F3=Exit   F4=Prompt   F9=Retrieve   F12=Cancel</span>
            </div>
            
            <div class="terminal-footer">
                <div class="terminal-row error-line">
                    <span class="text-error" id="cmd-error">&nbsp;</span>
                </div>
                <div class="terminal-row status-bar">
                    <span class="stat-block">KB: COMMAND</span>
                    <span class="stat-block" id="stat-row-col">R05 C20</span>
                    <span class="stat-block msg-waiting">SYSTEM READY</span>
                </div>
            </div>
        `;

        // Focus command input
        const cmdInput = document.getElementById("cmd-input");
        if (cmdInput) {
            cmdInput.focus();
            cmdInput.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    handleCommandSubmit(cmdInput.value);
                } else if (e.key === "F3") {
                    e.preventDefault();
                    powerOffTerminal();
                } else {
                    playKeyClick();
                }
            });
            cmdInput.addEventListener("input", updateCursorPosition);
        }
        return;
    }

    if (termState === "RUNNING_APP") {
        screen.innerHTML = `
            <div class="terminal-row row-header">
                <span class="col-left font-large">CUSTOMER BALANCE LOOKUP DEMO</span>
                <span class="col-right" id="term-date">${dateStr}</span>
            </div>
            <div class="terminal-row row-sub">
                <span class="col-right">BANK-01</span>
            </div>
            
            <div class="terminal-row margin-y-2">
                <span class="text-green">Enter a 5-digit Customer ID to search records:</span>
            </div>

            <div class="terminal-row input-line">
                <span class="text-green">Customer ID . . . :</span>
                <span class="input-container">
                    <input type="text" id="cust-id-input" maxlength="5" autofocus autocomplete="off" value="${currentInputBuffer}">
                    <span class="custom-cursor"></span>
                </span>
            </div>

            <div class="terminal-row">
                <span class="text-green">Customer Name . . :</span>
                <span class="text-output" id="out-name">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
            </div>

            <div class="terminal-row">
                <span class="text-green">Account Balance . :</span>
                <span class="text-output" id="out-balance">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
            </div>

            <div class="terminal-row input-line">
                <span class="text-green">Transaction (D/W) . :</span>
                <span class="input-container">
                    <input type="text" id="tx-type-input" maxlength="1" autocomplete="off" class="narrow-input">
                    <span class="custom-cursor"></span>
                </span>
            </div>

            <div class="terminal-row input-line">
                <span class="text-green">Amount . . . . . . . :</span>
                <span class="input-container">
                    <input type="text" id="tx-amt-input" maxlength="10" autocomplete="off" class="medium-input">
                    <span class="custom-cursor"></span>
                </span>
            </div>

            <div class="terminal-footer">
                <div class="terminal-row exit-hint">
                    <span class="text-green">F3=Exit Screen</span>
                </div>
                <div class="terminal-row error-line">
                    <span class="text-error" id="err-message">&nbsp;</span>
                </div>
                <div class="terminal-row status-bar">
                    <span class="stat-block">KB: NUMERIC</span>
                    <span class="stat-block" id="stat-row-col">R05 C28</span>
                    <span class="stat-block msg-waiting" id="stat-wait">RUNNING BANKAPP</span>
                </div>
            </div>
        `;

        // Focus app input and bind events to all inputs
        const inputs = [
            document.getElementById("cust-id-input"),
            document.getElementById("tx-type-input"),
            document.getElementById("tx-amt-input")
        ];

        inputs.forEach(inp => {
            if (!inp) return;
            if (inp.id === "cust-id-input") inp.focus();

            inp.addEventListener("focus", updateCursorPosition);

            inp.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    playEnterClunk();
                    processTransactionFlow();
                } else if (e.key === "F3") {
                    e.preventDefault();
                    exitAppGracefully();
                } else if (e.key === "F6") {
                    e.preventDefault();
                    playEnterClunk();
                    termState = "ADD_CUSTOMER";
                    currentInputBuffer = "";
                    renderScreen();
                } else {
                    // Prevent typing non-digits on ID and Amount
                    if (inp.id !== "tx-type-input" && e.key.length === 1 && !/[0-9.]/.test(e.key)) {
                        e.preventDefault();
                        playBeep();
                    } else if (inp.id === "tx-type-input" && e.key.length === 1 && !/[dDwW]/.test(e.key)) {
                        e.preventDefault();
                        playBeep();
                    } else if (e.key.length === 1) {
                        playKeyClick();
                    }
                }
            });

            inp.addEventListener("input", () => {
                if (inp.id === "cust-id-input") {
                    currentInputBuffer = inp.value;
                }
                updateCursorPosition();
            });
        });
        
        // Re-execute lookup if ID exists
        if (currentInputBuffer) {
            executeLookup(currentInputBuffer);
        }
        return;
    }

    if (termState === "ADD_CUSTOMER") {
        screen.innerHTML = `
            <div class="terminal-row row-header">
                <span class="col-left font-large">NEW CUSTOMER REGISTRATION</span>
                <span class="col-right" id="term-date">${dateStr}</span>
            </div>
            <div class="terminal-row row-sub">
                <span class="col-right">BANK-01</span>
            </div>
            
            <div class="terminal-row margin-y-2">
                <span class="text-green">Enter details below to create a new customer account:</span>
            </div>

            <div class="terminal-row input-line">
                <span class="text-green">Customer ID . . . :</span>
                <span class="input-container">
                    <input type="text" id="add-id-input" maxlength="5" autofocus autocomplete="off">
                    <span class="custom-cursor"></span>
                </span>
            </div>

            <div class="terminal-row input-line">
                <span class="text-green">Customer Name . . :</span>
                <span class="input-container">
                    <input type="text" id="add-name-input" maxlength="25" autocomplete="off">
                    <span class="custom-cursor"></span>
                </span>
            </div>

            <div class="terminal-row input-line">
                <span class="text-green">Opening Balance . :</span>
                <span class="input-container">
                    <input type="text" id="add-bal-input" maxlength="10" autocomplete="off">
                    <span class="custom-cursor"></span>
                </span>
            </div>

            <div class="terminal-footer">
                <div class="terminal-row exit-hint">
                    <span class="text-green">F12=Cancel (Return to Menu)</span>
                </div>
                <div class="terminal-row error-line">
                    <span class="text-error" id="err-message">&nbsp;</span>
                </div>
                <div class="terminal-row status-bar">
                    <span class="stat-block">KB: ALPHA</span>
                    <span class="stat-block" id="stat-row-col">R06 C28</span>
                    <span class="stat-block msg-waiting" id="stat-wait">ADD CUSTOMER</span>
                </div>
            </div>
        `;

        const inputs = [
            document.getElementById("add-id-input"),
            document.getElementById("add-name-input"),
            document.getElementById("add-bal-input")
        ];

        inputs.forEach(inp => {
            if (!inp) return;
            if (inp.id === "add-id-input") inp.focus();

            inp.addEventListener("focus", updateCursorPosition);

            inp.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    playEnterClunk();
                    processAddCustomerFlow();
                } else if (e.key === "F3") {
                    e.preventDefault();
                    exitAppGracefully();
                } else if (e.key === "F12") {
                    e.preventDefault();
                    playEnterClunk();
                    termState = "RUNNING_APP";
                    renderScreen();
                } else {
                    // Prevent typing non-digits on ID and Balance
                    if (inp.id === "add-id-input" && e.key.length === 1 && !/[0-9]/.test(e.key)) {
                        e.preventDefault();
                        playBeep();
                    } else if (inp.id === "add-bal-input" && e.key.length === 1 && !/[0-9.]/.test(e.key)) {
                        e.preventDefault();
                        playBeep();
                    } else if (e.key.length === 1) {
                        playKeyClick();
                    }
                }
            });

            inp.addEventListener("input", updateCursorPosition);
        });
        return;
    }

    if (termState === "SIGN_OFF") {
        screen.innerHTML = `
            <div class="terminal-row" style="margin-top: 6rem; text-align: center; width: 100%;">
                <span class="col-left font-large" style="text-align: center; color: var(--crt-green-dim);">+++ JOBLOG TERMINATED GRACEFULLY +++</span>
            </div>
            <div class="terminal-row" style="margin-top: 1rem; text-align: center; width: 100%;">
                <span class="col-left" style="text-align: center;">ILE COBOL Program BANKAPP ended.</span>
            </div>
            <div class="terminal-row" style="margin-top: 0.5rem; text-align: center; width: 100%;">
                <span class="col-left" style="text-align: center;">Press F3 or Enter to return to Command Line</span>
            </div>
        `;
    }
}

// Track input characters and update custom status bar coordinates
function updateCursorPosition() {
    const activeInput = document.activeElement;
    const cursor = activeInput?.nextElementSibling; // in container, custom-cursor is next sibling
    const coordElem = document.getElementById("stat-row-col");
    
    if (activeInput && coordElem && activeInput.tagName === "INPUT") {
        const len = activeInput.value.length;
        let baseCol = 28;
        let rowStr = "05";
        
        if (activeInput.id === "cmd-input") {
            baseCol = 20;
            rowStr = "05";
        } else if (activeInput.id === "tx-type-input") {
            baseCol = 28;
            rowStr = "11";
        } else if (activeInput.id === "tx-amt-input") {
            baseCol = 28;
            rowStr = "13";
        } else if (activeInput.id === "add-id-input") {
            baseCol = 28;
            rowStr = "06";
        } else if (activeInput.id === "add-name-input") {
            baseCol = 28;
            rowStr = "08";
        } else if (activeInput.id === "add-bal-input") {
            baseCol = 28;
            rowStr = "10";
        }
        
        const finalCol = baseCol + len;
        coordElem.textContent = `R${rowStr} C${finalCol.toString().padStart(2, "0")}`;
        
        if (cursor && cursor.classList.contains("custom-cursor")) {
            cursor.style.left = `${len * 11}px`;
        }
    }
}

// Execute command on Command Entry line
function handleCommandSubmit(cmdText) {
    playEnterClunk();
    const cleanCmd = cmdText.trim().toUpperCase();
    const errLine = document.getElementById("cmd-error");
    
    if (!cleanCmd) return;

    if (cleanCmd.startsWith("CALL PGM(BANKAPP)") || cleanCmd === "CALL BANKAPP") {
        if (!compileSteps.db || !compileSteps.ui || !compileSteps.cobol) {
            playBeep();
            errLine.textContent = "CPF0001: Program BANKAPP not found in library *LIBL. Compiles pending.";
        } else {
            errLine.textContent = "";
            termState = "RUNNING_APP";
            currentInputBuffer = "";
            renderScreen();
        }
    } else if (cleanCmd === "SIGNOFF" || cleanCmd === "EXIT") {
        powerOffTerminal();
    } else {
        playBeep();
        errLine.textContent = `CPF9802: Command "${cleanCmd}" not emulated. Try: CALL PGM(BANKAPP)`;
    }
}

// Execute customer balance lookup database fetch
function executeLookup(idVal) {
    const record = mockDatabase[idVal.trim()];
    const nameOut = document.getElementById("out-name");
    const balanceOut = document.getElementById("out-balance");
    const errMsg = document.getElementById("err-message");
    
    if (errMsg) {
        errMsg.style.color = "var(--crt-error)";
        if (errMsg.parentElement) errMsg.parentElement.classList.add("text-error");
    }

    if (record) {
        nameOut.textContent = record.name;
        balanceOut.textContent = formatCurrency(record.balance);
        errMsg.innerHTML = "&nbsp;";
        document.querySelector(".terminal-screen").classList.remove("indicator-99");
    } else {
        nameOut.innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";
        balanceOut.innerHTML = "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";
        
        if (idVal.trim().length > 0) {
            playBeep();
            errMsg.textContent = "Customer ID not found!";
            document.querySelector(".terminal-screen").classList.add("indicator-99");
        } else {
            errMsg.innerHTML = "&nbsp;";
            document.querySelector(".terminal-screen").classList.remove("indicator-99");
        }
    }
}

// Process Deposit or Withdrawal flow and rewrite back to the database
function processTransactionFlow() {
    const idVal = document.getElementById("cust-id-input").value.trim();
    const typeVal = document.getElementById("tx-type-input").value.trim().toUpperCase();
    const amtVal = document.getElementById("tx-amt-input").value.trim();
    
    const nameOut = document.getElementById("out-name");
    const balanceOut = document.getElementById("out-balance");
    const errMsg = document.getElementById("err-message");
    
    const record = mockDatabase[idVal];
    
    if (!record) {
        executeLookup(idVal);
        return;
    }
    
    if (typeVal) {
        if (typeVal === "D") {
            const amt = parseFloat(amtVal);
            if (isNaN(amt) || amt <= 0) {
                playBeep();
                errMsg.style.color = "var(--crt-error)";
                errMsg.textContent = "Amount must be greater than 0!";
                document.querySelector(".terminal-screen").classList.add("indicator-99");
                return;
            }
            
            // Rewrite local database record
            record.balance += amt;
            playChime();
            
            // Set success indicator style to green
            errMsg.style.color = "var(--crt-green)";
            errMsg.textContent = "Deposit processed successfully!";
            if (errMsg.parentElement) errMsg.parentElement.classList.remove("text-error");
            
            // Synchronize control panel table view
            renderDBTable();
        } else if (typeVal === "W") {
            const amt = parseFloat(amtVal);
            if (isNaN(amt) || amt <= 0) {
                playBeep();
                errMsg.style.color = "var(--crt-error)";
                errMsg.textContent = "Amount must be greater than 0!";
                document.querySelector(".terminal-screen").classList.add("indicator-99");
                return;
            }
            
            if (record.balance >= amt) {
                // Rewrite local database record
                record.balance -= amt;
                playChime();
                
                // Set success indicator style to green
                errMsg.style.color = "var(--crt-green)";
                errMsg.textContent = "Withdrawal processed successfully!";
                if (errMsg.parentElement) errMsg.parentElement.classList.remove("text-error");
                
                // Synchronize control panel table
                renderDBTable();
            } else {
                playBeep();
                errMsg.style.color = "var(--crt-error)";
                errMsg.textContent = "Insufficient funds for withdrawal!";
                document.querySelector(".terminal-screen").classList.add("indicator-99");
            }
        } else {
            playBeep();
            errMsg.style.color = "var(--crt-error)";
            errMsg.textContent = "Invalid transaction! Use D or W.";
            document.querySelector(".terminal-screen").classList.add("indicator-99");
        }
        
        // Clear transaction inputs on screen
        document.getElementById("tx-type-input").value = "";
        document.getElementById("tx-amt-input").value = "";
        
        // Refresh display fields
        nameOut.textContent = record.name;
        balanceOut.textContent = formatCurrency(record.balance);
    } else {
        // Simple search lookup
        executeLookup(idVal);
    }
}

// Process Add Customer Registration form
function processAddCustomerFlow() {
    const idVal = document.getElementById("add-id-input").value.trim();
    const nameVal = document.getElementById("add-name-input").value.trim();
    const balVal = document.getElementById("add-bal-input").value.trim();
    const errMsg = document.getElementById("err-message");
    
    if (errMsg) {
        errMsg.style.color = "var(--crt-error)";
        if (errMsg.parentElement) errMsg.parentElement.classList.add("text-error");
    }

    // Validate ID
    if (!/^\d{5}$/.test(idVal)) {
        playBeep();
        errMsg.textContent = "Customer ID must be exactly 5 digits!";
        document.querySelector(".terminal-screen").classList.add("indicator-99");
        return;
    }

    // Check if duplicate ID
    if (mockDatabase[idVal]) {
        playBeep();
        errMsg.textContent = "Customer ID already exists!";
        document.querySelector(".terminal-screen").classList.add("indicator-99");
        return;
    }

    // Validate Name
    if (!nameVal) {
        playBeep();
        errMsg.textContent = "Customer Name cannot be empty!";
        document.querySelector(".terminal-screen").classList.add("indicator-99");
        return;
    }

    // Validate Balance
    const bal = parseFloat(balVal);
    if (isNaN(bal) || bal < 0) {
        playBeep();
        errMsg.textContent = "Opening Balance must be positive!";
        document.querySelector(".terminal-screen").classList.add("indicator-99");
        return;
    }

    // Success: Register customer in local mock database
    mockDatabase[idVal] = { id: idVal, name: nameVal, balance: bal };
    playChime();

    // Show success message (in green)
    errMsg.style.color = "var(--crt-green)";
    errMsg.textContent = "Customer registered successfully!";
    if (errMsg.parentElement) errMsg.parentElement.classList.remove("text-error");
    document.querySelector(".terminal-screen").classList.remove("indicator-99");

    // Clear form inputs
    document.getElementById("add-id-input").value = "";
    document.getElementById("add-name-input").value = "";
    document.getElementById("add-bal-input").value = "";

    // Sync database grid
    renderDBTable();
    
    // Put focus back to the ID field
    document.getElementById("add-id-input").focus();
}

// Exit the COBOL app gracefully back to Command Entry
function exitAppGracefully() {
    playEnterClunk();
    termState = "SIGN_OFF";
    renderScreen();
    
    // Listen to exit-page keys to return to command prompt
    const returnHandler = (e) => {
        if (termState === "SIGN_OFF" && (e.key === "Enter" || e.key === "F3" || e.type === "click")) {
            e.preventDefault();
            termState = "COMMAND_ENTRY";
            playEnterClunk();
            renderScreen();
            window.removeEventListener("keydown", returnHandler);
            document.getElementById("crt-monitor").removeEventListener("click", returnHandler);
        }
    };
    
    setTimeout(() => {
        window.addEventListener("keydown", returnHandler);
        document.getElementById("crt-monitor").addEventListener("click", returnHandler);
    }, 200);
}

// Terminal Hardware power toggle buttons
function powerOffTerminal() {
    const monitor = document.getElementById("crt-monitor");
    const overlay = document.getElementById("power-off-screen");
    const powerBtn = document.getElementById("btn-power");
    
    playKeyClick();
    stopHum();
    
    monitor.classList.add("shutdown-anim");
    setTimeout(() => {
        overlay.classList.add("active");
        monitor.classList.remove("shutdown-anim");
        powerBtn.classList.add("off");
        termState = "POWER_OFF";
    }, 400);
}

function powerOnTerminal() {
    const overlay = document.getElementById("power-off-screen");
    const powerBtn = document.getElementById("btn-power");
    
    playKeyClick();
    overlay.classList.remove("active");
    powerBtn.classList.remove("off");
    termState = "BOOT_IPL";
    renderScreen();
    
    setTimeout(() => {
        termState = "COMMAND_ENTRY";
        renderScreen();
        if (document.getElementById("sound-toggle").checked) {
            startHum();
        }
    }, 2000);
}

function togglePower() {
    if (termState === "POWER_OFF") {
        powerOnTerminal();
    } else {
        powerOffTerminal();
    }
}

// Wire form buttons & Keypad buttons
function initControlPanel() {
    // DB Form Submit handler
    document.getElementById("db-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const id = document.getElementById("db-id").value.trim();
        const name = document.getElementById("db-name").value.trim();
        const balance = parseFloat(document.getElementById("db-balance").value);
        
        if (!/^\d{5}$/.test(id)) {
            alert("ID must be exactly 5 digits.");
            return;
        }

        mockDatabase[id] = { id, name, balance };
        renderDBTable();
        
        // Reset form
        document.getElementById("db-id").value = "";
        document.getElementById("db-name").value = "";
        document.getElementById("db-balance").value = "";
        
        playEnterClunk();

        // If app is currently looking up this id, update display
        if (termState === "RUNNING_APP") {
            const inputVal = document.getElementById("cust-id-input").value;
            if (inputVal === id) {
                executeLookup(id);
            }
        }
    });

    // Sound Switch toggle click
    document.getElementById("sound-toggle").addEventListener("change", (e) => {
        if (e.target.checked && termState !== "POWER_OFF") {
            initAudio();
            startHum();
        } else {
            stopHum();
        }
    });

    // Terminal hardware power button
    document.getElementById("btn-power").addEventListener("click", togglePower);

    // On Screen Terminal Keypad buttons
    document.getElementById("key-f3").addEventListener("click", (e) => {
        if (termState === "RUNNING_APP" || termState === "ADD_CUSTOMER") {
            exitAppGracefully();
        } else if (termState === "COMMAND_ENTRY") {
            powerOffTerminal();
        } else if (termState === "SIGN_OFF") {
            termState = "COMMAND_ENTRY";
            playEnterClunk();
            renderScreen();
        }
    });

    document.getElementById("key-f6").addEventListener("click", (e) => {
        if (termState === "RUNNING_APP") {
            playEnterClunk();
            termState = "ADD_CUSTOMER";
            currentInputBuffer = "";
            renderScreen();
        }
    });

    document.getElementById("key-f12").addEventListener("click", (e) => {
        if (termState === "ADD_CUSTOMER") {
            playEnterClunk();
            termState = "RUNNING_APP";
            renderScreen();
        }
    });

    document.getElementById("key-clear").addEventListener("click", () => {
        playKeyClick();
        const activeInput = document.querySelector(".input-container input");
        if (activeInput) {
            activeInput.value = "";
            currentInputBuffer = "";
            updateCursorPosition();
            if (termState === "RUNNING_APP") {
                executeLookup("");
            }
        }
    });

    document.getElementById("key-enter").addEventListener("click", () => {
        if (termState === "RUNNING_APP") {
            playEnterClunk();
            processTransactionFlow();
        } else if (termState === "ADD_CUSTOMER") {
            playEnterClunk();
            processAddCustomerFlow();
        } else if (termState === "COMMAND_ENTRY") {
            const activeInput = document.querySelector(".input-container input");
            if (activeInput) {
                handleCommandSubmit(activeInput.value);
            }
        } else if (termState === "SIGN_OFF") {
            termState = "COMMAND_ENTRY";
            playEnterClunk();
            renderScreen();
        }
    });
}

// Document Load entrypoint
document.addEventListener("DOMContentLoaded", () => {
    initTabs();
    initCompiles();
    initControlPanel();
    renderDBTable();
    renderScreen();
});
