# Visualisation-Final-Project

# Student Housing Visualization

## Overview

This project is an interactive web-based visualization that explores student housing costs across Austria. The goal of the project is to provide insights into how housing expenses differ between university locations, accommodation types, and over time.

The visualization focuses on the financial challenges students face when choosing accommodation and allows users to explore regional differences, housing options, and affordability through interactive maps and charts.


## Technologies Used

- HTML
- CSS
- JavaScript
- D3.js

No additional build tools or package installation are required.

## How to Run the Project Locally

### 1. Clone the Repository

```bash
git clone https://github.com/tiba-h/Visualisation-Final-Project.git
```

### 2. Open the Project Folder

```bash
cd Visualisation-Final-Project
```

### 3. Start a Local Server

Because the project loads CSV files, it should be run through a local server instead of opening `index.html` directly.

Using Python 3:

```bash
python3 -m http.server 8000
```

On some systems, use:

```bash
python -m http.server 8000
```

### 4. Open the Website

Open the following URL in a browser:

```text
http://localhost:8000
```

## Project Structure

```text
Visualisation-Final-Project/
│
├── data/
│   ├── vis3_data - Finanzierung Studium.csv
│   ├── vis3_data - Wohnart 2015.csv
│   ├── vis3_data - Wohnart 2019.csv
│   └── ...
├── app.js
├── index.html
├── README.md
└── styles.css

```