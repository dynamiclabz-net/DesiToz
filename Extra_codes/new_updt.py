import shutil
import os
import zipfile


def copy_files(source, destination, file_paths):
    for path in file_paths:
        try:
            src = os.path.join(source, path)
            dest = os.path.join(destination, path)

            os.makedirs(os.path.dirname(dest), exist_ok=True)
            shutil.copy2(src, dest)
        except Exception as e:
            print(f"{path} - Failed to copy {src} to {dest}: {e}")

    print("Files copied successfully!")


# Example usage
source = r"C:\Users\Divyam Shah\Downloads\desitoz-website-build\public"
destination = r"C:\Users\Divyam Shah\OneDrive\Desktop\Dynamic Labz\Clients\Clients\Dessitoz\DesiToz"


# source = r"C:\Users\Divyam Shah\Downloads\ruby-chemicals"
# destination = r"C:\Users\Divyam Shah\OneDrive\Desktop\Dynamic Labz\Clients\Clients\Ruby Chemicals\RubyChemicals\RubyChemicals"


file_paths = [

"js/config.js",
"js/home.js",
"css/home.css",
"index.html",
"product.html",
"cart.html",
"checkout.html",
"account.html",

]


def extract_zip():
    zip_path = r"C:\Users\Divyam Shah\Downloads\desitoz-website-build.zip"
    extract_path = r"C:\Users\Divyam Shah\Downloads\desitoz-website-build"

    # zip_path = r"C:\Users\Divyam Shah\Downloads\ruby-chemicals.zip"
    # extract_path = r"C:\Users\Divyam Shah\Downloads\ruby-chemicals"

    if os.path.exists(extract_path):
        shutil.rmtree(extract_path)

    with zipfile.ZipFile(zip_path, 'r') as zip_ref:
        zip_ref.extractall(extract_path)

    print("Extraction completed successfully!")

extract_zip()
copy_files(source, destination, file_paths)