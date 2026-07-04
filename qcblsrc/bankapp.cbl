       IDENTIFICATION DIVISION.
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
      *    DATABASE FILE (PHYSICAL FILE) - ACCESS BY UNIQUE KEY
           SELECT CUSTPF ASSIGN TO DATABASE-CUSTPF
               ORGANIZATION IS INDEXED
               ACCESS MODE IS RANDOM
               RECORD KEY IS EXTERNALLY-DESCRIBED-KEY
               FILE STATUS IS DB-STATUS.

      *    UI DISPLAY FILE - TRANSACTION WORKSTATION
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
      *    STATUS VARIABLES FOR TRACKING I/O OPERATIONS
       01  DB-STATUS             PIC X(2).
       01  FM-STATUS             PIC X(2).

      *    INDICATORS MAPPED TO THE 5250 DISPLAY SCREEN CONSTRAINTS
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
           
      *    MAIN PROGRAM EXECUTION LOOP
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

      *    RESET ERROR STATE ON USER SUBMISSION
           MOVE SPACES TO ERRMSG OF MENUI.
           MOVE B"0" TO IN-ERR-HI.

      *    PERFORM CUSTOMER LOOKUP
           MOVE CUSTID OF MENUI TO CUSTID OF CUSTREC.
           READ CUSTPF KEY IS CUSTID.

            IF DB-STATUS = "00"
      *        RECORD FOUND: PROCESS TRANSACTION CHECKS
               IF TXTYPE OF MENUI = "D" OR = "d"
                   IF TXAMT OF MENUI > ZERO
                       ADD TXAMT OF MENUI TO BALANCE OF CUSTREC
                       REWRITE CUST-REC
                       IF DB-STATUS = "00"
                           MOVE "Deposit processed successfully!"
                             TO ERRMSG OF MENUI
                           MOVE B"1" TO IN-ERR-HI
                       ELSE
                           MOVE "Database write error!" TO ERRMSG OF MENUI
                           MOVE B"1" TO IN-ERR-HI
                       END-IF
                   ELSE
                       MOVE "Amount must be greater than 0!"
                         TO ERRMSG OF MENUI
                       MOVE B"1" TO IN-ERR-HI
                   END-IF
               ELSE
                   IF TXTYPE OF MENUI = "W" OR = "w"
                       IF TXAMT OF MENUI > ZERO
                           IF BALANCE OF CUSTREC >= TXAMT OF MENUI
                               SUBTRACT TXAMT OF MENUI
                                 FROM BALANCE OF CUSTREC
                               REWRITE CUST-REC
                               IF DB-STATUS = "00"
                                   MOVE "Withdrawal processed successfully!"
                                     TO ERRMSG OF MENUI
                                   MOVE B"1" TO IN-ERR-HI
                               ELSE
                                   MOVE "Database write error!"
                                     TO ERRMSG OF MENUI
                                   MOVE B"1" TO IN-ERR-HI
                               END-IF
                           ELSE
                               MOVE "Insufficient funds for withdrawal!"
                                 TO ERRMSG OF MENUI
                               MOVE B"1" TO IN-ERR-HI
                           END-IF
                       ELSE
                           MOVE "Amount must be greater than 0!"
                             TO ERRMSG OF MENUI
                           MOVE B"1" TO IN-ERR-HI
                       END-IF
                   ELSE
                       IF TXTYPE OF MENUI NOT = SPACES AND
                          TXTYPE OF MENUI NOT = LOW-VALUES
                           MOVE "Invalid transaction! Use D or W."
                             TO ERRMSG OF MENUI
                           MOVE B"1" TO IN-ERR-HI
                       END-IF
                   END-IF
               END-IF

      *        ALWAYS BIND CURRENT BUFFER VALUES BACK TO DISPLAY
               MOVE CUSTNAME OF CUSTREC TO CUSTNAME OF MENUI
               MOVE BALANCE OF CUSTREC TO BALANCE OF MENUI
            ELSE
      *        RECORD NOT FOUND: BLANK FIELDS AND TRIGGER DISPLAY ERROR MSG
               MOVE SPACES TO CUSTNAME OF MENUI
               MOVE ZEROES TO BALANCE OF MENUI
               MOVE "Customer ID not found!" TO ERRMSG OF MENUI
               MOVE B"1" TO IN-ERR-HI
            END-IF.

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
            END-IF.
