# as400-cobol-banking-demo

A traditional, green-screen Banking Customer application built for the IBM i (AS/400) midrange architecture. This project showcases a modern DevOps workflow by managing native IBM i source code in GitHub and developing entirely within Visual Studio Code.

## 🛠️ Architecture Stack
* **IDE:** VS Code (utilizing the "Code for IBM i" extension ecosystem)
* **Language:** ILE COBOL
* **User Interface:** 5250 Green Screen via DDS Display Files (`*DSPF`)
* **Database:** Traditional Flat Files via DDS Physical Files (`*PF`) and Logical Files (`*LF`)

## 🗺️ System Architecture

The following diagram shows the relationship between the native source definitions on IBM i and the local web sandbox environment:

```mermaid
graph TD
    subgraph "Native IBM i (AS/400) Host Environment"
        subgraph "Source Members (IFS)"
            PF["custpf.pf (DDS Physical Database definition)"]
            DSPF["bankfm.dspf (DDS Screen Layout specification)"]
            CBL["bankapp.cbl (ILE COBOL Program Logic)"]
        end

        subgraph "QSYS.LIB Compiled Objects"
            PFObj["*PF File Database (Customer record table)"]
            DSPFObj["*DSPF Display File (Workstation mapping buffer)"]
            PGMObj["*PGM Executable (Transaction compiled program)"]
            
            PF -->|CRTPF| PFObj
            DSPF -->|CRTDSPF| DSPFObj
            CBL -->|CRTBNDCBL| PGMObj
            
            PGMObj <-->|Read/Write Workstation Buffer| DSPFObj
            PGMObj <-->|Indexed Key Query lookup| PFObj
        end

        Emulator["5250 Terminal Emulator (DSP01 Green Screen)"] <-->|5250 Data Stream| DSPFObj
    end

    subgraph "Local Web Sandbox Simulator (Offline Dev)"
        Browser["Local Browser (index.html)"]
        CSS["styles.css (Glowing Phosphor CRT Screen Filter & Flicker)"]
        JS["script.js (5250 OS State Machine & Web Audio Synthesizer)"]
        DB["Local Mock DB (JSON memory data mapping CUSTPF records)"]

        Browser --> CSS
        Browser --> JS
        JS <--> DB
        JS -->|Prints Compile Events| Console[Emulated Console Log Output]
    end
```

## 📂 Project Structure
```text
as400-cobol-banking-demo/
├── qddssrc/
│   ├── custpf.pf       # Flat File Database (Physical File)
│   └── bankfm.dspf     # Green Screen UI Layout (Display File)
├── qcblsrc/
│   └── bankapp.cbl     # ILE COBOL Core Application Logic
├── simulator/
│   ├── index.html      # Local 5250 Green Screen Workbench
│   ├── styles.css      # Retro Screen & Glow CSS Styling
│   └── script.js       # Web Audio Sounds & Simulation Logic
└── README.md           # Project Documentation
```

## 💻 Running the Local Simulator

Since native IBM i objects require an AS/400 midrange server, you can use the built-in **interactive web simulator** to experience the program's lifecycle locally.

### 1. Launch the Simulator
* **Option A (Direct):** Open [simulator/index.html](file:///c:/Users/kurma/OneDrive/Documents/Workspace/as400-cobol-banking-demo/simulator/index.html) in your browser.
* **Option B (VS Code Live Server):** Right-click `index.html` in VS Code and select **Open with Live Server**.
* **Option C (CLI):** Run `python -m http.server 8000` inside the `simulator` directory, then navigate to `http://localhost:8000/`.

### 2. Operating the Simulation Workflow
1. **Power On:** Click the red power button `⏻` on the terminal to boot the simulated 3477 terminal workstation (IPL sequence).
2. **Compile the Code:**
   * Open the **Compiles** tab in the dashboard on the right.
   * Click **Run Command** in sequence for Step A, Step B, and Step C.
3. **Run the Program:**
   * Once fully compiled, go to the terminal command entry and type:
     ```text
     CALL PGM(BANKAPP)
     ```
   * Press **Enter** (or click the screen's **ENTER** key) to execute.
4. **Interactive Search:**
   * Enter a valid Customer ID (e.g., `10001`, `10002`) and press **Enter** to search.
5. **Process Transactions (Deposits & Withdrawals):**
   * Perform a search lookup first to load a customer.
   * Press **Tab** to move focus to the **Transaction (D/W)** field and type `D` (Deposit) or `W` (Withdrawal).
   * Press **Tab** to move focus to the **Amount** field and type a numeric value (e.g., `500.50`).
   * Press **Enter** (or click **ENTER** on the keypad) to execute. The balance will update instantly on the screen and in the right-hand database table.
6. **Register a New Customer (Green Screen):**
   * From the search screen, press **F6** (or click **F6 (Add Cust)** on the keypad).
   * Type in the new ID, Customer Name, and Opening Balance.
   * Press **Enter** to register. The mock database will update immediately.
   * Press **F12** (or click **F12 (Cancel)**) to return to the search screen.
7. **Exit:** Press **F3** on your keyboard (or click **F3 (Exit)**) to gracefully terminate the application and return to command entry.

---

## 🚀 GitHub Pages Deployment

You can host the interactive terminal simulator publicly on **GitHub Pages** directly from your repository:

1. Push your local workspace changes to your GitHub repository.
2. On GitHub, navigate to your repository's **Settings** tab.
3. Select **Pages** from the left-side navigation menu.
4. Under **Build and deployment**, set the source to **Deploy from a branch**.
5. Select the `main` (or default) branch and the `/` (root) directory, then click **Save**.
6. GitHub will generate a deployment link in a few minutes:
   ```text
   https://<your-username>.github.io/<your-repository-name>/
   ```

---

## 🏗️ Compilation Sequence

Files must be compiled in a strict order due to dependency paths. You can execute these commands directly through the VS Code Extension action bindings or your terminal:

### Step A: Compile the Database (Flat File)
```text
CRTPF FILE(YOUR_LIB/CUSTPF) SRCSTMF('/home/your_username/projects/as400-cobol-banking-demo/qddssrc/custpf.pf')
```

### Step B: Compile the UI Layout (Green Screen)
```text
CRTDSPF FILE(YOUR_LIB/BANKFM) SRCSTMF('/home/your_username/projects/as400-cobol-banking-demo/qddssrc/bankfm.dspf')
```

### Step C: Compile the Main Program (COBOL)
```text
CRTBNDCBL PGM(YOUR_LIB/BANKAPP) SRCSTMF('/home/your_username/projects/as400-cobol-banking-demo/qcblsrc/bankapp.cbl')
```

---

## 🖥️ Running the Demo

1. Open your preferred **5250 Terminal Emulator** (or use the built-in emulator terminal inside VS Code).
2. Ensure your target library is in your library list:
   ```text
   ADDLIBLE LIB(YOUR_LIB)
   ```
3. Execute the program to start the application:
   ```text
   CALL PGM(BANKAPP)
   ```

### 💡 Core Application Features

This demo implements several essential concepts used in real-world AS/400 (IBM i) banking systems:

1. **Database Keyed Lookup (`CHAIN` / `READ`):**
   * Queries the Physical File (`CUSTPF`) using a random key search to fetch names and balances.

2. **Database Updates (`REWRITE`):**
   * Adjusts customer record accounts in `CUSTPF` dynamically when handling deposits and withdrawals.

3. **Database Additions (`WRITE`):**
   * Appends newly created customer records from the native `ADDREC` screen format directly into the physical database.

4. **DDS Indicator Mapping:**
   * Uses indicators `99` (balance lookup error) and `97` (registration error) to toggle visual display attributes dynamically on the screen.

5. **Navigation & Termination Keys (`CA03` / `CA12` / `CF06`):**
   * Mapped keys: F3 (Exit), F6 (Add Customer registration menu), and F12 (Cancel registration and return to lookups).

6. **Web Audio Synthesized Atmosphere:**
   * Synthesizes continuous 60Hz cathode-ray tube (CRT) hum and visual/audio alert sound effects (key clicks, validation alarms, and transaction register chimes) client-side.

